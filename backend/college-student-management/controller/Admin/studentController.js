const mongoose = require("mongoose");
const student = require("../../model/admin/student");
const User = require("../../model/fronted/register");
const Batch = require("../../model/admin/batch");
const Course = require("../../model/admin/course");
const Department = require("../../model/admin/department");
const { linkStudentToUser, unlinkStudent } = require("../../utils/accountLinker");
const {
  getNormalizedRole,
  sameId,
  resolveHodScope,
  hodOwnsStudent,
  resolveTeacherScope,
  teacherOwnsStudent,
} = require("../../utils/rbacScope");

/**
 * Helper to resolve batch ID if passed as ObjectId or Batch name.
 */
const resolveBatchId = async (batchInput) => {
  if (!batchInput) return null;
  if (mongoose.Types.ObjectId.isValid(batchInput)) {
    return new mongoose.Types.ObjectId(batchInput);
  }
  const found = await Batch.findOne({ batchName: String(batchInput).trim() });
  return found ? found._id : null;
};

/**
 * Helper to resolve department ID if passed as ObjectId or Department name.
 */
const resolveDepartmentId = async (deptInput) => {
  if (!deptInput) return null;
  if (mongoose.Types.ObjectId.isValid(deptInput)) {
    return new mongoose.Types.ObjectId(deptInput);
  }
  const found = await Department.findOne({
    DepartmentName: new RegExp(`^${String(deptInput).trim()}$`, "i")
  });
  return found ? found._id : null;
};

/**
 * Helper to resolve course ID and name if passed as ObjectId or Course name.
 */
const resolveCourse = async (courseInput) => {
  if (!courseInput) return { courseId: null, courseName: "" };
  if (mongoose.Types.ObjectId.isValid(courseInput)) {
    const found = await Course.findById(courseInput);
    if (found) {
      return { courseId: found._id, courseName: found.courseName };
    }
    return { courseId: new mongoose.Types.ObjectId(courseInput), courseName: "" };
  }
  const foundByName = await Course.findOne({
    courseName: new RegExp(`^${String(courseInput).trim()}$`, "i")
  });
  return {
    courseId: foundByName ? foundByName._id : null,
    courseName: foundByName ? foundByName.courseName : String(courseInput).trim()
  };
};

const addStudent = async (req, res) => {
  try {
    const { email } = req.body;
    const cleanEmail = email ? email.toLowerCase().trim() : "";
    const existingstudent = await student.findOne({ email: cleanEmail });
    if (existingstudent) {
      return res.status(400).json({
        status: false,
        statusCode: 400,
        message: "A student with this email already exists"
      });
    }

    const photo = req?.file?.filename;

    const batchId = await resolveBatchId(req.body.batch || req.body.batchId);
    let departmentId = await resolveDepartmentId(req.body.department || req.body.departmentId);
    const resolvedCourse = await resolveCourse(req.body.Course || req.body.course || req.body.courseId);

    const role = getNormalizedRole(req);
    if (role === "hod") {
      const scope = await resolveHodScope(req.user);
      if (!scope.deptId) {
        return res.status(403).json({
          status: false,
          statusCode: 403,
          message: "Access denied: No department assigned to this HOD account",
        });
      }
      if (departmentId && !sameId(departmentId, scope.deptId)) {
        return res.status(403).json({
          status: false,
          statusCode: 403,
          message: "Access denied: You can only add students to your assigned department",
        });
      }
      if (batchId && !scope.batchIds.some((bid) => sameId(bid, batchId))) {
        return res.status(403).json({
          status: false,
          statusCode: 403,
          message: "Access denied: Selected batch does not belong to your department",
        });
      }
      if (!departmentId) {
        departmentId = scope.deptId;
      }
    }

    const studentData = await student.create({
      ...req.body,
      email: cleanEmail,
      image: photo,
      Course: req.body.Course || (resolvedCourse.courseId ? String(resolvedCourse.courseId) : ""),
      course: resolvedCourse.courseId,
      rollNumber: req.body.rollNumber || req.body.RollNumber || "",
      semester: Number(req.body.semester || req.body.Semester || 1),
      batch: batchId,
      department: departmentId,
      parentName: req.body.parentName || req.body.ParentName || req.body.guardianName || "",
      parentContact: req.body.parentContact || req.body.ParentContact || req.body.guardianPhone || "",
      status: req.body.status || "Active"
    });

    // Ensure reciprocal User login account exists for portal authentication
    let userAccount = await User.findOne({ email: cleanEmail });
    if (!userAccount) {
      userAccount = await User.create({
        full_name: studentData.StudentName,
        email: cleanEmail,
        mobile_no: studentData.Phonenumber,
        course: resolvedCourse.courseName || studentData.Course,
        role: "student",
        status: studentData.status || "Active",
        password: null,
        studentId: studentData._id
      });
    }

    studentData.userId = userAccount._id;
    await studentData.save();

    if (userAccount.studentId?.toString() !== studentData._id.toString()) {
      userAccount.studentId = studentData._id;
      await userAccount.save();
    }

    await studentData.populate([
      { path: "course", select: "courseName courseCode duration totalSemester" },
      { path: "batch", select: "batchName session strength courseName" },
      { path: "department", select: "DepartmentName DepartmentCode HOD" }
    ]);

    res.status(201).json({
      status: true,
      statusCode: 201,
      message: "Student added successfully and login account provisioned",
      data: studentData
    });
  } catch (error) {
    res.status(500).json({
      status: false,
      statusCode: 500,
      message: error.message || "Failed to add student"
    });
  }
};

const findStudent = async (req, res) => {
  try {
    const { id } = req.params;
    const studentData = await student
      .findById(id)
      .populate("course", "courseName courseCode duration totalSemester")
      .populate("batch", "batchName session strength courseName")
      .populate("department", "DepartmentName DepartmentCode HOD")
      .populate("userId", "full_name email role status");

    if (!studentData) {
      return res.status(404).json({
        status: false,
        statusCode: 404,
        message: "Student not found"
      });
    }

    const role = getNormalizedRole(req);
    if (role === "hod") {
      const scope = await resolveHodScope(req.user);
      if (!hodOwnsStudent(scope, studentData)) {
        return res.status(403).json({
          status: false,
          statusCode: 403,
          message: "Access denied: Student belongs to another department",
        });
      }
    } else if (role === "teacher") {
      const scope = await resolveTeacherScope(req.user);
      if (!teacherOwnsStudent(scope, studentData)) {
        return res.status(403).json({
          status: false,
          statusCode: 403,
          message: "Access denied: Student is not in your assigned classes",
        });
      }
    } else if (role === "student") {
      const ownsRecord =
        sameId(studentData.userId, req.user?.id) ||
        sameId(studentData._id, req.user?.studentId);
      if (!ownsRecord) {
        return res.status(403).json({
          status: false,
          statusCode: 403,
          message: "Access denied: You can only view your own student profile",
        });
      }
    }

    res.status(200).json({
      status: true,
      statusCode: 200,
      message: "found student successfully",
      data: studentData
    });
  } catch (error) {
    res.status(500).json({
      status: false,
      statusCode: 500,
      message: error.message || "Error finding student"
    });
  }
};

const updateStudent = async (req, res) => {
  try {
    const { id } = req.params;
    const existingStudent = await student.findById(id);
    if (!existingStudent) {
      return res.status(404).json({
        status: false,
        statusCode: 404,
        message: "Student not found"
      });
    }

    const updateData = { ...req.body };

    if (updateData.email) {
      updateData.email = updateData.email.toLowerCase().trim();
    }

    if (updateData.batch !== undefined || updateData.batchId !== undefined) {
      updateData.batch = await resolveBatchId(updateData.batch || updateData.batchId);
    }

    if (updateData.department !== undefined || updateData.departmentId !== undefined) {
      updateData.department = await resolveDepartmentId(updateData.department || updateData.departmentId);
    }

    let resolvedCourse = null;
    if (updateData.Course !== undefined || updateData.course !== undefined || updateData.courseId !== undefined) {
      resolvedCourse = await resolveCourse(updateData.Course || updateData.course || updateData.courseId);
      updateData.course = resolvedCourse.courseId;
    }

    const role = getNormalizedRole(req);
    if (role === "hod") {
      const scope = await resolveHodScope(req.user);
      if (!hodOwnsStudent(scope, existingStudent)) {
        return res.status(403).json({
          status: false,
          statusCode: 403,
          message: "Access denied: Student belongs to another department",
        });
      }
      if (updateData.department && !sameId(updateData.department, scope.deptId)) {
        return res.status(403).json({
          status: false,
          statusCode: 403,
          message: "Access denied: Cannot transfer student outside your department",
        });
      }
      if (updateData.batch && !scope.batchIds.some((bid) => sameId(bid, updateData.batch))) {
        return res.status(403).json({
          status: false,
          statusCode: 403,
          message: "Access denied: Cannot assign student to a batch outside your department",
        });
      }
    }

    if (updateData.RollNumber && !updateData.rollNumber) {
      updateData.rollNumber = updateData.RollNumber;
    }
    if (updateData.Semester && !updateData.semester) {
      updateData.semester = updateData.Semester;
    }
    if (updateData.ParentName && !updateData.parentName) {
      updateData.parentName = updateData.ParentName;
    }
    if (updateData.ParentContact && !updateData.parentContact) {
      updateData.parentContact = updateData.ParentContact;
    }

    const studentData = await student
      .findByIdAndUpdate(id, updateData, { new: true })
      .populate("course", "courseName courseCode duration totalSemester")
      .populate("batch", "batchName session strength courseName")
      .populate("department", "DepartmentName DepartmentCode HOD");

    if (!studentData) {
      return res.status(404).json({
        status: false,
        statusCode: 404,
        message: "Student not found"
      });
    }

    // Keep linked User account in sync
    if (studentData.userId) {
      const userUpdate = {};
      if (updateData.StudentName) userUpdate.full_name = updateData.StudentName;
      if (updateData.Phonenumber) userUpdate.mobile_no = updateData.Phonenumber;
      if (updateData.Course) userUpdate.course = resolvedCourse?.courseName || updateData.Course;
      if (updateData.status) userUpdate.status = updateData.status;
      if (Object.keys(userUpdate).length > 0) {
        await User.findByIdAndUpdate(studentData.userId, userUpdate).catch(() => {});
      }
    }

    res.status(200).json({
      status: true,
      statusCode: 200,
      message: "student updated successfully",
      data: studentData
    });
  } catch (error) {
    res.status(500).json({
      status: false,
      statusCode: 500,
      message: error.message || "Error updating student"
    });
  }
};

const deleteStudent = async (req, res) => {
  try {
    const { id } = req.params;
    const existingStudent = await student.findById(id);
    if (!existingStudent) {
      return res.status(404).json({
        status: false,
        statusCode: 404,
        message: "Student not found"
      });
    }

    if (getNormalizedRole(req) === "hod") {
      const scope = await resolveHodScope(req.user);
      if (!hodOwnsStudent(scope, existingStudent)) {
        return res.status(403).json({
          status: false,
          statusCode: 403,
          message: "Access denied: Student belongs to another department",
        });
      }
    }

    const studentData = await student.findByIdAndDelete(id);

    // Referential integrity cleanup: prevent broken references across collections
    const marksModel = require("../../model/admin/marks");
    const feesModel = require("../../model/admin/fees");
    const admissionModel = require("../../model/admin/admission");

    await Promise.all([
      marksModel.deleteMany({ student: id }).catch(() => {}),
      feesModel.updateMany({ studentId: id }, { $set: { studentId: null } }).catch(() => {}),
      User.updateMany({ studentId: id }, { $set: { studentId: null } }).catch(() => {}),
      admissionModel.updateMany({ studentId: id }, { $set: { studentId: null } }).catch(() => {})
    ]);

    res.status(200).json({
      status: true,
      statusCode: 200,
      message: "student deleted successfully",
      data: studentData
    });
  } catch (error) {
    res.status(500).json({
      status: false,
      statusCode: 500,
      message: error.message || "Error deleting student"
    });
  }
};

const viewAllStudent = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    let filter = {};
    const role = getNormalizedRole(req);
    if (role === "hod") {
      const scope = await resolveHodScope(req.user);
      if (!scope.deptId) {
        filter = { _id: null };
      } else {
        filter = {
          $or: [
            { department: scope.deptId },
            { batch: { $in: scope.batchIds } },
            { course: { $in: scope.courseIds } },
            { Course: { $in: [...scope.courseNames, ...scope.courseIds.map(String)] } },
          ],
        };
      }
    } else if (role === "teacher") {
      const scope = await resolveTeacherScope(req.user);
      if (scope.batchIds.length === 0 && scope.batchNames.length === 0) {
        filter = { _id: null };
      } else {
        filter = {
          $or: [
            { batch: { $in: scope.batchIds } },
            { Batch: { $in: scope.batchNames } },
          ],
        };
      }
    }

    const totalStudents = await student.countDocuments(filter);

    const studentData = await student
      .find(filter)
      .populate("course", "courseName courseCode duration totalSemester")
      .populate("batch", "batchName session strength courseName")
      .populate("department", "DepartmentName DepartmentCode HOD")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    res.status(200).json({
      status: true,
      statusCode: 200,
      message: "Student found successfully",
      data: studentData,
      currentPage: page,
      totalPages: Math.ceil(totalStudents / limit),
      totalStudents,
      limit,
      hasPrevPage: page > 1,
      hasNextPage: page < Math.ceil(totalStudents / limit),
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({
      status: false,
      statusCode: 500,
      message: "Error",
      error: error.message,
    });
  }
};

const updateStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const studentRes = await student.findById(id);

    if (!studentRes) {
      return res.status(404).json({
        status: false,
        message: "Student not found",
      });
    }

    if (getNormalizedRole(req) === "hod") {
      const scope = await resolveHodScope(req.user);
      if (!hodOwnsStudent(scope, studentRes)) {
        return res.status(403).json({
          status: false,
          message: "Access denied: Student belongs to another department",
        });
      }
    }

    studentRes.status = studentRes.status === "Active" ? "Inactive" : "Active";
    await studentRes.save();

    // Keep linked authentication user account status in sync
    if (studentRes.userId) {
      await User.findByIdAndUpdate(studentRes.userId, { status: studentRes.status }).catch(() => {});
    }

    return res.status(200).json({
      status: true,
      message: "Status updated successfully",
      data: studentRes,
    });
  } catch (error) {
    console.log(error);
    return res.status(500).json({
      status: false,
      message: error.message,
    });
  }
};

const linkAccount = async (req, res) => {
  try {
    const { studentId, userId } = req.body;
    if (getNormalizedRole(req) === "hod") {
      const st = await student.findById(studentId);
      if (!st) {
        return res.status(404).json({ status: false, message: "Student not found" });
      }
      const scope = await resolveHodScope(req.user);
      if (!hodOwnsStudent(scope, st)) {
        return res.status(403).json({ status: false, message: "Access denied: Student belongs to another department" });
      }
    }
    const result = await linkStudentToUser({ studentId, userId });
    return res.status(result.statusCode).json(result);
  } catch (error) {
    return res.status(500).json({ status: false, message: error.message });
  }
};

const unlinkAccount = async (req, res) => {
  try {
    const { id } = req.params;
    if (getNormalizedRole(req) === "hod") {
      const st = await student.findById(id);
      if (!st) {
        return res.status(404).json({ status: false, message: "Student not found" });
      }
      const scope = await resolveHodScope(req.user);
      if (!hodOwnsStudent(scope, st)) {
        return res.status(403).json({ status: false, message: "Access denied: Student belongs to another department" });
      }
    }
    const result = await unlinkStudent(id);
    return res.status(result.statusCode).json(result);
  } catch (error) {
    return res.status(500).json({ status: false, message: error.message });
  }
};

const getLinkStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const st = await student.findById(id).populate("userId", "full_name email mobile_no role");
    if (!st) {
      return res.status(404).json({ status: false, message: "Student not found" });
    }
    if (getNormalizedRole(req) === "hod") {
      const scope = await resolveHodScope(req.user);
      if (!hodOwnsStudent(scope, st)) {
        return res.status(403).json({ status: false, message: "Access denied: Student belongs to another department" });
      }
    }
    return res.status(200).json({
      status: true,
      isLinked: Boolean(st.userId),
      student: {
        id: st._id,
        name: st.StudentName,
        email: st.email
      },
      linkedAccount: st.userId || null
    });
  } catch (error) {
    return res.status(500).json({ status: false, message: error.message });
  }
};

module.exports = {
  addStudent,
  findStudent,
  updateStudent,
  deleteStudent,
  viewAllStudent,
  updateStatus,
  linkAccount,
  unlinkAccount,
  getLinkStatus
};

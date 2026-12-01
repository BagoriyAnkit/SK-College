const mongoose = require("mongoose");
const Faculty = require("../model/admin/faculty");
const Department = require("../model/admin/department");
const Course = require("../model/admin/course");
const Batch = require("../model/admin/batch");
const Student = require("../model/admin/student");
const Exam = require("../model/admin/exam");

const getNormalizedRole = (req) =>
  String(req?.user?.role || "").toLowerCase().trim();

const escapeRegex = (str) =>
  String(str || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const sameId = (a, b) => {
  if (!a || !b) return false;
  const valA = typeof a === "object" && a._id ? a._id : a;
  const valB = typeof b === "object" && b._id ? b._id : b;
  return String(valA) === String(valB);
};

/**
 * Resolves the Faculty record linked to the authenticated AdminUser (HOD or Teacher).
 */
const resolveFacultyForUser = async (user) => {
  if (!user) return null;

  let facultyRecord = null;
  if (user.facultyId && mongoose.Types.ObjectId.isValid(user.facultyId)) {
    facultyRecord = await Faculty.findById(user.facultyId);
  }
  if (!facultyRecord && user.id && mongoose.Types.ObjectId.isValid(user.id)) {
    facultyRecord = await Faculty.findOne({ userId: user.id });
  }
  if (!facultyRecord && user.email) {
    facultyRecord = await Faculty.findOne({
      Email: new RegExp(`^${escapeRegex(user.email.trim())}$`, "i"),
    });
  }
  return facultyRecord;
};

/**
 * Resolves complete department-level scope for an authenticated HOD user.
 */
const resolveHodScope = async (user) => {
  const facultyRecord = await resolveFacultyForUser(user);
  let departmentDoc = null;

  if (facultyRecord) {
    if (facultyRecord.department) {
      departmentDoc = await Department.findById(facultyRecord.department);
    }
    if (!departmentDoc) {
      departmentDoc = await Department.findOne({ hod: facultyRecord._id });
    }
    if (!departmentDoc && facultyRecord.Department) {
      departmentDoc = await Department.findOne({
        DepartmentName: new RegExp(
          `^${escapeRegex(facultyRecord.Department.trim())}$`,
          "i"
        ),
      });
    }
    if (!departmentDoc && facultyRecord.TeacherName) {
      departmentDoc = await Department.findOne({
        HOD: new RegExp(
          `^${escapeRegex(facultyRecord.TeacherName.trim())}$`,
          "i"
        ),
      });
    }
  }

  if (!departmentDoc && user?.name) {
    departmentDoc = await Department.findOne({
      HOD: new RegExp(`^${escapeRegex(user.name.trim())}$`, "i"),
    });
  }

  if (!departmentDoc) {
    return {
      facultyRecord,
      departmentDoc: null,
      deptId: null,
      deptName: null,
      courses: [],
      courseIds: [],
      courseNames: [],
      batches: [],
      batchIds: [],
      batchNames: [],
      facultyList: [],
      facultyIds: [],
    };
  }

  const deptId = departmentDoc._id;
  const deptName = departmentDoc.DepartmentName;
  const deptNameRegex = new RegExp(`^${escapeRegex(deptName)}$`, "i");

  const courses = await Course.find({
    $or: [
      { department: deptName },
      { department: deptNameRegex },
      { department: String(deptId) },
    ],
  }).lean();
  const courseIds = courses.map((c) => c._id);
  const courseNames = courses.map((c) => c.courseName).filter(Boolean);

  const batches = await Batch.find({
    $or: [
      { course: { $in: courseIds } },
      { courseName: { $in: courseNames } },
    ],
  }).lean();
  const batchIds = batches.map((b) => b._id);
  const batchNames = batches.map((b) => b.batchName).filter(Boolean);

  const facultyList = await Faculty.find({
    $or: [
      { department: deptId },
      { Department: deptName },
      { Department: deptNameRegex },
    ],
  }).lean();
  const facultyIds = facultyList.map((f) => f._id);

  return {
    facultyRecord,
    departmentDoc,
    deptId,
    deptName,
    courses,
    courseIds,
    courseNames,
    batches,
    batchIds,
    batchNames,
    facultyList,
    facultyIds,
  };
};

const hodOwnsCourse = (scope, courseDoc) => {
  if (!scope?.deptId || !courseDoc) return false;
  const deptVal = String(courseDoc.department || "").trim();
  return (
    deptVal === String(scope.deptId) ||
    deptVal.toLowerCase() === String(scope.deptName || "").toLowerCase()
  );
};

const hodOwnsBatch = (scope, batchDoc) => {
  if (!scope?.deptId || !batchDoc) return false;
  if (batchDoc.course && scope.courseIds.some((cid) => sameId(cid, batchDoc.course))) {
    return true;
  }
  const cName = String(batchDoc.courseName || "").trim().toLowerCase();
  return Boolean(
    cName && scope.courseNames.some((cn) => cn.toLowerCase() === cName)
  );
};

const hodOwnsFaculty = (scope, facultyDoc) => {
  if (!scope?.deptId || !facultyDoc) return false;
  if (facultyDoc.department && sameId(facultyDoc.department, scope.deptId)) {
    return true;
  }
  const fDept = String(facultyDoc.Department || "").trim().toLowerCase();
  return Boolean(fDept && fDept === String(scope.deptName || "").toLowerCase());
};

const hodOwnsStudent = (scope, studentDoc) => {
  if (!scope?.deptId || !studentDoc) return false;
  if (studentDoc.department && sameId(studentDoc.department, scope.deptId)) {
    return true;
  }
  if (studentDoc.batch && scope.batchIds.some((bid) => sameId(bid, studentDoc.batch))) {
    return true;
  }
  if (studentDoc.course && scope.courseIds.some((cid) => sameId(cid, studentDoc.course))) {
    return true;
  }
  const sCourse = String(studentDoc.Course || "").trim().toLowerCase();
  return Boolean(
    sCourse &&
      (scope.courseIds.some((cid) => String(cid).toLowerCase() === sCourse) ||
        scope.courseNames.some((cn) => cn.toLowerCase() === sCourse))
  );
};

const hodOwnsExam = (scope, examDoc) => {
  if (!scope?.deptId || !examDoc) return false;
  if (examDoc.course && scope.courseIds.some((cid) => sameId(cid, examDoc.course))) {
    return true;
  }
  if (examDoc.batch && scope.batchIds.some((bid) => sameId(bid, examDoc.batch))) {
    return true;
  }
  const cName = String(examDoc.courseName || "").trim().toLowerCase();
  if (cName && scope.courseNames.some((cn) => cn.toLowerCase() === cName)) {
    return true;
  }
  const bName = String(examDoc.batchName || "").trim().toLowerCase();
  return Boolean(bName && scope.batchNames.some((bn) => bn.toLowerCase() === bName));
};

/**
 * Resolves class/batch-level scope for an authenticated Teacher user.
 */
const resolveTeacherScope = async (user) => {
  const facultyRecord = await resolveFacultyForUser(user);
  if (!facultyRecord) {
    return {
      facultyRecord: null,
      batches: [],
      batchIds: [],
      batchNames: [],
      courseIds: [],
      courseNames: [],
    };
  }

  const batches = await Batch.find({ classTeacher: facultyRecord._id }).lean();
  const batchIds = batches.map((b) => b._id);
  const batchNames = batches.map((b) => b.batchName).filter(Boolean);
  const courseIds = batches.map((b) => b.course).filter(Boolean);
  const courseNames = batches.map((b) => b.courseName).filter(Boolean);

  return {
    facultyRecord,
    batches,
    batchIds,
    batchNames,
    courseIds,
    courseNames,
  };
};

const teacherOwnsBatch = (scope, batchDoc) => {
  if (!scope?.facultyRecord || !batchDoc) return false;
  return (
    sameId(batchDoc.classTeacher, scope.facultyRecord._id) ||
    scope.batchIds.some((bid) => sameId(bid, batchDoc._id))
  );
};

const teacherOwnsStudent = (scope, studentDoc) => {
  if (!scope?.facultyRecord || !studentDoc) return false;
  if (studentDoc.batch && scope.batchIds.some((bid) => sameId(bid, studentDoc.batch))) {
    return true;
  }
  const bName = String(studentDoc.Batch || "").trim().toLowerCase();
  return Boolean(bName && scope.batchNames.some((bn) => bn.toLowerCase() === bName));
};

const teacherOwnsExam = (scope, examDoc) => {
  if (!scope?.facultyRecord || !examDoc) return false;
  if (examDoc.batch && scope.batchIds.some((bid) => sameId(bid, examDoc.batch))) {
    return true;
  }
  const bName = String(examDoc.batchName || examDoc.ClassId || "").trim().toLowerCase();
  return Boolean(bName && scope.batchNames.some((bn) => bn.toLowerCase() === bName));
};

/**
 * Resolves the verified Student profile for an authenticated Student user.
 */
const resolveStudentForUser = async (user) => {
  if (!user || !user.id) return null;

  let studentDoc = null;
  if (user.studentId && mongoose.Types.ObjectId.isValid(user.studentId)) {
    const candidate = await Student.findById(user.studentId);
    if (candidate && sameId(candidate.userId, user.id)) {
      studentDoc = candidate;
    }
  }
  if (!studentDoc && mongoose.Types.ObjectId.isValid(user.id)) {
    studentDoc = await Student.findOne({ userId: user.id });
  }
  return studentDoc;
};

/**
 * Builds a MongoDB filter for exams belonging to an HOD or Teacher scope.
 */
const buildScopedExamFilter = async (role, user) => {
  if (role === "hod") {
    const scope = await resolveHodScope(user);
    if (!scope.deptId) return { _id: null };
    return {
      $or: [
        { course: { $in: scope.courseIds } },
        { batch: { $in: scope.batchIds } },
        { courseName: { $in: scope.courseNames } },
        { batchName: { $in: scope.batchNames } },
      ],
    };
  }
  if (role === "teacher") {
    const scope = await resolveTeacherScope(user);
    if (scope.batchIds.length === 0) return { _id: null };
    return {
      $or: [
        { batch: { $in: scope.batchIds } },
        { batchName: { $in: scope.batchNames } },
      ],
    };
  }
  return {};
};

module.exports = {
  getNormalizedRole,
  sameId,
  escapeRegex,
  resolveFacultyForUser,
  resolveHodScope,
  hodOwnsCourse,
  hodOwnsBatch,
  hodOwnsFaculty,
  hodOwnsStudent,
  hodOwnsExam,
  resolveTeacherScope,
  teacherOwnsBatch,
  teacherOwnsStudent,
  teacherOwnsExam,
  resolveStudentForUser,
  buildScopedExamFilter,
};

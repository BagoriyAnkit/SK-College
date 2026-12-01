const mongoose = require("mongoose");
const User = require("../../model/fronted/register");
const Student = require("../../model/admin/student");
const Exam = require("../../model/admin/exam");
const Marks = require("../../model/admin/marks");
const Fees = require("../../model/admin/fees");
const Notice = require("../../model/admin/notice");
const { resolveStudentForUser, sameId } = require("../../utils/rbacScope");
const { calculateAggregateResult } = require("../Admin/examController");
const { buildReceiptDetails } = require("../Admin/feesController");

/**
 * GET /student-portal/profile
 * Returns ONLY the authenticated student's own profile and enrollment summary.
 */
const getMyProfile = async (req, res) => {
  try {
    const userDoc = await User.findById(req.user.id)
      .select("-password -resetPasswordToken -resetPasswordExpire")
      .lean();

    if (!userDoc) {
      return res.status(404).json({
        status: false,
        message: "Student user account not found",
      });
    }

    const studentDoc = await resolveStudentForUser(req.user);
    let populatedStudent = null;
    if (studentDoc) {
      populatedStudent = await Student.findById(studentDoc._id)
        .populate("batch", "batchName session strength courseName")
        .populate("department", "DepartmentName DepartmentCode HOD")
        .lean();
    }

    return res.status(200).json({
      status: true,
      data: {
        account: {
          id: userDoc._id,
          name: userDoc.full_name,
          email: userDoc.email,
          mobile: userDoc.mobile_no,
          course: userDoc.course,
          role: userDoc.role,
          status: userDoc.status,
        },
        linked: Boolean(populatedStudent),
        student: populatedStudent,
      },
    });
  } catch (error) {
    return res.status(500).json({
      status: false,
      message: error.message || "Failed to load student profile",
    });
  }
};

/**
 * GET /student-portal/results
 * Returns ONLY the authenticated student's own exam schedules, marks, and marksheet.
 */
const getMyResults = async (req, res) => {
  try {
    const studentDoc = await resolveStudentForUser(req.user);
    if (!studentDoc) {
      return res.status(200).json({
        status: true,
        linked: false,
        message: "No academic student profile linked yet.",
        data: {
          subjects: [],
          missingExams: [],
          scheduledExams: [],
          summary: calculateAggregateResult([]),
        },
      });
    }

    const populatedStudent = await Student.findById(studentDoc._id)
      .populate("batch", "batchName session")
      .populate("department", "DepartmentName DepartmentCode")
      .lean();

    const marksList = await Marks.find({ student: studentDoc._id })
      .populate("exam", "examName ExamName examType subject maxMarks minMarks examDate academicYear")
      .populate("course", "courseName")
      .populate("batch", "batchName")
      .sort({ createdAt: 1 })
      .lean();

    const studentBatchId = studentDoc.batch?._id || studentDoc.batch;
    const batchExams = studentBatchId
      ? await Exam.find({ batch: studentBatchId }).sort({ examDate: 1 }).lean()
      : [];

    const enteredExamIds = new Set(
      marksList
        .map((m) => (m.exam?._id || m.exam)?.toString())
        .filter(Boolean)
    );

    const missingExams = batchExams
      .filter((ex) => !enteredExamIds.has(ex._id.toString()))
      .map((ex) => ({
        examId: ex._id,
        examName: ex.examName || ex.ExamName,
        examType: ex.examType,
        subject: ex.subject,
        maxMarks: ex.maxMarks || ex.MaxMarks || 100,
        minMarks: ex.minMarks !== undefined ? ex.minMarks : 33,
        examDate: ex.examDate,
        status: "Not Entered",
      }));

    const aggregate = calculateAggregateResult(marksList);

    const subjects = marksList.map((m) => ({
      marksId: m._id,
      examId: m.exam?._id || m.exam,
      examName: m.exam?.examName || m.exam?.ExamName || "Exam",
      examType: m.exam?.examType || "Semester",
      subject: m.subject || m.exam?.subject || "Subject",
      maxMarks: m.maxMarks || m.exam?.maxMarks || 100,
      minMarks: m.exam?.minMarks !== undefined ? m.exam.minMarks : 33,
      marksObtained: m.marksObtained,
      percentage: m.percentage,
      grade: m.grade,
      status: m.status,
      remarks: m.remarks || "",
      examDate: m.exam?.examDate || null,
    }));

    return res.status(200).json({
      status: true,
      linked: true,
      data: {
        student: {
          _id: populatedStudent._id,
          name: populatedStudent.StudentName,
          rollNumber: populatedStudent.rollNumber || "N/A",
          course: populatedStudent.Course || "General",
          batch: populatedStudent.batch?.batchName || "N/A",
          department: populatedStudent.department?.DepartmentName || "General",
          semester: populatedStudent.semester || 1,
        },
        subjects,
        missingExams,
        scheduledExams: batchExams,
        summary: {
          ...aggregate,
          isComplete: missingExams.length === 0,
          totalScheduledExams: batchExams.length,
        },
      },
    });
  } catch (error) {
    return res.status(500).json({
      status: false,
      message: error.message || "Failed to load student results",
    });
  }
};

/**
 * GET /student-portal/fees
 * Returns ONLY the authenticated student's own fee ledgers and payment history.
 */
const getMyFees = async (req, res) => {
  try {
    const studentDoc = await resolveStudentForUser(req.user);
    if (!studentDoc) {
      return res.status(200).json({
        status: true,
        linked: false,
        data: [],
        summary: { totalFees: 0, paidAmount: 0, dueAmount: 0, discount: 0 },
      });
    }

    const feeRecords = await Fees.find({ studentId: studentDoc._id })
      .sort({ createdAt: -1 })
      .lean();

    const summary = feeRecords.reduce(
      (acc, f) => ({
        totalFees: acc.totalFees + Number(f.totalFees || 0),
        paidAmount: acc.paidAmount + Number(f.paidAmount || 0),
        dueAmount: acc.dueAmount + Number(f.dueAmount || 0),
        discount: acc.discount + Number(f.discount || 0),
      }),
      { totalFees: 0, paidAmount: 0, dueAmount: 0, discount: 0 }
    );

    return res.status(200).json({
      status: true,
      linked: true,
      data: feeRecords,
      summary,
    });
  } catch (error) {
    return res.status(500).json({
      status: false,
      message: error.message || "Failed to load student fees",
    });
  }
};

/**
 * GET /student-portal/fees/:feeId/receipt/:paymentId
 * Verifies record ownership before returning a student's fee receipt.
 */
const getMyFeeReceipt = async (req, res) => {
  try {
    const { feeId, paymentId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(feeId)) {
      return res.status(400).json({ status: false, message: "Invalid fee ID" });
    }

    const studentDoc = await resolveStudentForUser(req.user);
    if (!studentDoc) {
      return res.status(403).json({
        status: false,
        message: "Access forbidden: No linked student profile found",
      });
    }

    const feeDoc = await Fees.findById(feeId).populate(
      "studentId",
      "StudentName email Phonenumber Course RollNumber rollNumber"
    );
    if (!feeDoc) {
      return res.status(404).json({ status: false, message: "Fee record not found" });
    }

    // Strict record ownership verification
    if (!sameId(feeDoc.studentId, studentDoc._id)) {
      return res.status(403).json({
        status: false,
        message: "Access forbidden: You can only view your own fee receipts",
      });
    }

    let paymentIndex = (feeDoc.payments || []).findIndex(
      (p) => String(p._id) === String(paymentId) || String(p.receiptNo) === String(paymentId)
    );
    if (paymentIndex === -1 && !isNaN(paymentId)) {
      const idx = parseInt(paymentId, 10);
      if (idx >= 0 && idx < (feeDoc.payments || []).length) {
        paymentIndex = idx;
      }
    }

    if (paymentIndex === -1) {
      return res.status(404).json({ status: false, message: "Payment receipt not found" });
    }

    const receiptData = buildReceiptDetails(feeDoc, feeDoc.payments[paymentIndex], paymentIndex);
    return res.status(200).json({
      status: true,
      data: receiptData,
    });
  } catch (error) {
    return res.status(500).json({
      status: false,
      message: error.message || "Failed to load fee receipt",
    });
  }
};

/**
 * GET /student-portal/notices
 * Returns notices targeted to "all" or "students".
 */
const getMyNotices = async (req, res) => {
  try {
    const notices = await Notice.find({
      for_whom: { $in: ["all", "students", "All", "Students"] },
    })
      .sort({ createdAt: -1 })
      .limit(20)
      .lean();

    return res.status(200).json({
      status: true,
      data: notices,
    });
  } catch (error) {
    return res.status(500).json({
      status: false,
      message: error.message || "Failed to load notices",
    });
  }
};

module.exports = {
  getMyProfile,
  getMyResults,
  getMyFees,
  getMyFeeReceipt,
  getMyNotices,
};

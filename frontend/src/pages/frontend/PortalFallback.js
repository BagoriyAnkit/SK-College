import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Award,
  Bell,
  CreditCard,
  FileText,
  GraduationCap,
  LogOut,
  Printer,
  Receipt,
  ShieldCheck,
  User,
  Wallet,
  X,
} from "lucide-react";
import moment from "moment";
import Header from "./Header";
import Footer from "./Footer";
import SEO from "../../Components/SEO";
import { getAuthUser, clearAuth } from "../../utils/auth";
import {
  GetMyStudentProfile,
  GetMyStudentResults,
  GetMyStudentFees,
  GetMyStudentFeeReceipt,
  GetMyStudentNotices,
} from "../../Service/frontend/StudentPortal";

export default function PortalFallback() {
  const navigate = useNavigate();
  const authUser = getAuthUser();
  const role = authUser?.role || "student";

  const [activeTab, setActiveTab] = useState("profile");
  const [loading, setLoading] = useState(true);
  const [profileData, setProfileData] = useState(null);
  const [resultsData, setResultsData] = useState(null);
  const [feesData, setFeesData] = useState({ data: [], summary: {} });
  const [notices, setNotices] = useState([]);
  const [receiptModal, setReceiptModal] = useState({ open: false, data: null, loading: false });

  useEffect(() => {
    const loadPortal = async () => {
      try {
        setLoading(true);
        const [profRes, resRes, feeRes, notRes] = await Promise.all([
          GetMyStudentProfile().catch(() => null),
          GetMyStudentResults().catch(() => null),
          GetMyStudentFees().catch(() => null),
          GetMyStudentNotices().catch(() => null),
        ]);

        if (profRes?.data) setProfileData(profRes.data);
        if (resRes?.data) setResultsData(resRes.data);
        if (feeRes) {
          setFeesData({
            linked: feeRes.linked,
            data: Array.isArray(feeRes.data) ? feeRes.data : [],
            summary: feeRes.summary || {},
          });
        }
        if (notRes?.data) setNotices(Array.isArray(notRes.data) ? notRes.data : []);
      } catch (err) {
        console.error("Failed to load student portal:", err);
      } finally {
        setLoading(false);
      }
    };

    loadPortal();
  }, []);

  const handleLogout = () => {
    clearAuth();
    navigate("/login", { replace: true });
  };

  const handleViewReceipt = async (feeId, paymentId) => {
    try {
      setReceiptModal({ open: true, data: null, loading: true });
      const res = await GetMyStudentFeeReceipt(feeId, paymentId);
      setReceiptModal({ open: true, data: res?.data || null, loading: false });
    } catch (err) {
      setReceiptModal({ open: false, data: null, loading: false });
    }
  };

  const account = profileData?.account || {};
  const student = profileData?.student || null;
  const displayName = student?.StudentName || account?.name || authUser?.name || "Student";
  const displayEmail = student?.email || account?.email || authUser?.email || "";

  const subjects = resultsData?.subjects || [];
  const missingExams = resultsData?.missingExams || [];
  const resultSummary = resultsData?.summary || {};
  const feeLedgers = feesData?.data || [];
  const feeSummary = feesData?.summary || { totalFees: 0, paidAmount: 0, dueAmount: 0, discount: 0 };

  const formatINR = (val) => `₹${Number(val || 0).toLocaleString("en-IN")}`;

  const tabs = [
    { id: "profile", label: "My Profile", icon: User },
    { id: "results", label: "Exams & Results", icon: Award },
    { id: "fees", label: "Fees & Payments", icon: Wallet },
    { id: "notices", label: "Notices", icon: Bell },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-800 font-sans selection:bg-slate-900 selection:text-white justify-between">
      <SEO
        title="Student Portal | SK College of Technology"
        description="Authenticated student portal for SK College of Technology."
        noindex
      />
      <Header />

      <div className="pt-20 md:pt-28 flex-1">
        <main className="max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
          {/* Welcome Header */}
          <div className="bg-white rounded-2xl p-6 sm:p-8 border border-slate-200 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-slate-900 text-white flex items-center justify-center font-bold text-xl shadow-xs shrink-0">
                  {displayName.charAt(0).toUpperCase()}
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
                      Welcome, {displayName}
                    </h1>
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                      <ShieldCheck size={12} /> {role}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                    {displayEmail}
                    {student?.rollNumber ? ` • Roll No: ${student.rollNumber}` : ""}
                    {student?.Course ? ` • ${student.Course}` : ""}
                  </p>
                </div>
              </div>

              <button
                onClick={handleLogout}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold transition cursor-pointer shrink-0"
              >
                <LogOut size={14} /> Logout
              </button>
            </div>
          </div>

          {/* Summary KPI Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-xs">
              <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
                <span>Academic Program</span>
                <GraduationCap size={16} className="text-blue-600" />
              </div>
              <div className="text-lg font-bold text-slate-900 mt-1 truncate">
                {student?.Course || account?.course || "Not Assigned"}
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                {student?.batch?.batchName ? `Batch: ${student.batch.batchName}` : "Semester " + (student?.semester || 1)}
              </div>
            </div>

            <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-xs">
              <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
                <span>Overall Result</span>
                <Award size={16} className="text-emerald-600" />
              </div>
              <div className="text-lg font-bold text-slate-900 mt-1">
                {subjects.length > 0 ? `${resultSummary.percentage || 0}% (${resultSummary.grade || "-"})` : "No Marks Yet"}
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                {subjects.length} graded • {missingExams.length} pending
              </div>
            </div>

            <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-xs">
              <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
                <span>Fee Balance Due</span>
                <CreditCard size={16} className="text-amber-600" />
              </div>
              <div className="text-lg font-bold text-slate-900 mt-1">
                {formatINR(feeSummary.dueAmount)}
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                Paid: {formatINR(feeSummary.paidAmount)} / {formatINR(feeSummary.totalFees)}
              </div>
            </div>

            <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-xs">
              <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
                <span>Student Notices</span>
                <Bell size={16} className="text-indigo-600" />
              </div>
              <div className="text-lg font-bold text-slate-900 mt-1">{notices.length} Circulars</div>
              <div className="text-xs text-slate-500 mt-0.5">Department & campus announcements</div>
            </div>
          </div>

          {/* Portal Section Tabs */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="flex flex-wrap border-b border-slate-200 bg-slate-50/70 px-4 pt-3 gap-2">
              {tabs.map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-t-xl border-b-2 transition cursor-pointer ${
                      active
                        ? "bg-white text-slate-900 border-slate-900 shadow-2xs"
                        : "text-slate-500 border-transparent hover:text-slate-800"
                    }`}
                  >
                    <Icon size={14} />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="p-6">
              {loading ? (
                <div className="py-12 text-center text-sm text-slate-500">
                  Loading your student portal records...
                </div>
              ) : (
                <>
                  {/* PROFILE TAB */}
                  {activeTab === "profile" && (
                    <div className="space-y-6">
                      {!student && (
                        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs">
                          Your login account is active, but an academic student profile is not yet linked. Please contact college administration if details are missing.
                        </div>
                      )}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                          <h3 className="font-bold text-slate-900 uppercase tracking-wider text-[11px]">
                            Personal & Contact Information
                          </h3>
                          <div className="flex justify-between"><span className="text-slate-500">Full Name:</span><span className="font-semibold text-slate-900">{displayName}</span></div>
                          <div className="flex justify-between"><span className="text-slate-500">Email:</span><span className="font-semibold text-slate-900">{displayEmail}</span></div>
                          <div className="flex justify-between"><span className="text-slate-500">Phone:</span><span className="font-semibold text-slate-900">{student?.Phonenumber || account?.mobile || "N/A"}</span></div>
                          <div className="flex justify-between"><span className="text-slate-500">Parent / Guardian:</span><span className="font-semibold text-slate-900">{student?.parentName || "N/A"}</span></div>
                          <div className="flex justify-between"><span className="text-slate-500">Guardian Contact:</span><span className="font-semibold text-slate-900">{student?.parentContact || "N/A"}</span></div>
                          <div className="flex justify-between"><span className="text-slate-500">Address:</span><span className="font-semibold text-slate-900 text-right">{student?.address || "N/A"}</span></div>
                        </div>

                        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                          <h3 className="font-bold text-slate-900 uppercase tracking-wider text-[11px]">
                            Academic Enrollment Details
                          </h3>
                          <div className="flex justify-between"><span className="text-slate-500">Roll Number:</span><span className="font-semibold text-slate-900">{student?.rollNumber || "N/A"}</span></div>
                          <div className="flex justify-between"><span className="text-slate-500">Course:</span><span className="font-semibold text-slate-900">{student?.Course || account?.course || "N/A"}</span></div>
                          <div className="flex justify-between"><span className="text-slate-500">Department:</span><span className="font-semibold text-slate-900">{student?.department?.DepartmentName || "N/A"}</span></div>
                          <div className="flex justify-between"><span className="text-slate-500">Batch:</span><span className="font-semibold text-slate-900">{student?.batch?.batchName || "N/A"}</span></div>
                          <div className="flex justify-between"><span className="text-slate-500">Semester:</span><span className="font-semibold text-slate-900">Semester {student?.semester || 1}</span></div>
                          <div className="flex justify-between"><span className="text-slate-500">Status:</span><span className="font-semibold text-emerald-700">{student?.status || account?.status || "Active"}</span></div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* EXAMS & RESULTS TAB */}
                  {activeTab === "results" && (
                    <div className="space-y-6">
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                        <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                          <span className="text-[11px] text-slate-500 block">Total Obtained</span>
                          <span className="text-lg font-bold text-slate-900">
                            {resultSummary.totalObtained || 0} / {resultSummary.totalMax || 0}
                          </span>
                        </div>
                        <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                          <span className="text-[11px] text-slate-500 block">Percentage</span>
                          <span className="text-lg font-bold text-slate-900">{resultSummary.percentage || 0}%</span>
                        </div>
                        <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                          <span className="text-[11px] text-slate-500 block">Overall Grade</span>
                          <span className="text-lg font-bold text-slate-900">{resultSummary.grade || "-"}</span>
                        </div>
                        <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                          <span className="text-[11px] text-slate-500 block">Result Status</span>
                          <span className={`text-lg font-bold ${resultSummary.resultStatus === "Fail" ? "text-rose-600" : "text-emerald-700"}`}>
                            {subjects.length > 0 ? resultSummary.resultStatus : "Pending"}
                          </span>
                        </div>
                      </div>

                      <div className="overflow-x-auto border border-slate-200 rounded-xl">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                            <tr>
                              <th className="px-4 py-3">Exam</th>
                              <th className="px-4 py-3">Subject</th>
                              <th className="px-4 py-3 text-center">Date</th>
                              <th className="px-4 py-3 text-center">Marks</th>
                              <th className="px-4 py-3 text-center">Percentage</th>
                              <th className="px-4 py-3 text-center">Grade</th>
                              <th className="px-4 py-3 text-center">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {subjects.length > 0 ? (
                              subjects.map((sub, idx) => (
                                <tr key={sub.marksId || idx} className="hover:bg-slate-50">
                                  <td className="px-4 py-3 font-medium text-slate-900">{sub.examName}</td>
                                  <td className="px-4 py-3 text-slate-700">{sub.subject}</td>
                                  <td className="px-4 py-3 text-center text-slate-500">
                                    {sub.examDate ? moment(sub.examDate).format("DD MMM YYYY") : "N/A"}
                                  </td>
                                  <td className="px-4 py-3 text-center font-semibold">
                                    {sub.marksObtained} / {sub.maxMarks}
                                  </td>
                                  <td className="px-4 py-3 text-center">{sub.percentage}%</td>
                                  <td className="px-4 py-3 text-center font-bold">{sub.grade}</td>
                                  <td className="px-4 py-3 text-center">
                                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${sub.status === "Pass" ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>
                                      {sub.status}
                                    </span>
                                  </td>
                                </tr>
                              ))
                            ) : (
                              <tr>
                                <td colSpan="7" className="px-4 py-8 text-center text-slate-400">
                                  No exam marks recorded for your account yet.
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>

                      {missingExams.length > 0 && (
                        <div>
                          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                            Upcoming / Pending Evaluation Exams
                          </h4>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {missingExams.map((ex, i) => (
                              <div key={ex.examId || i} className="p-3 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-between text-xs">
                                <div>
                                  <div className="font-semibold text-slate-900">{ex.examName} ({ex.subject})</div>
                                  <div className="text-slate-500 mt-0.5">
                                    {ex.examDate ? moment(ex.examDate).format("DD MMM YYYY") : "TBD"} • Max Marks: {ex.maxMarks}
                                  </div>
                                </div>
                                <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 text-[11px] font-semibold">
                                  {ex.status}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* FEES & PAYMENTS TAB */}
                  {activeTab === "fees" && (
                    <div className="space-y-5">
                      {feeLedgers.length === 0 ? (
                        <div className="py-10 text-center text-xs text-slate-400">
                          No fee ledgers found for your student profile.
                        </div>
                      ) : (
                        feeLedgers.map((fee) => (
                          <div key={fee._id} className="border border-slate-200 rounded-xl overflow-hidden">
                            <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
                              <div>
                                <div className="font-bold text-slate-900 text-sm">
                                  {fee.courseName || student?.Course || "Course Fee Ledger"}
                                </div>
                                <div className="text-slate-500 mt-0.5">
                                  Total: {formatINR(fee.totalFees)} • Discount: {formatINR(fee.discount)} • Paid: {formatINR(fee.paidAmount)} • Due: {formatINR(fee.dueAmount)}
                                </div>
                              </div>
                              <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                                fee.status === "Paid"
                                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                  : fee.status === "Partial"
                                  ? "bg-amber-50 text-amber-700 border border-amber-200"
                                  : "bg-rose-50 text-rose-700 border border-rose-200"
                              }`}>
                                {fee.status}
                              </span>
                            </div>

                            <div className="overflow-x-auto">
                              <table className="w-full text-left text-xs">
                                <thead className="bg-white text-slate-500 border-b border-slate-100">
                                  <tr>
                                    <th className="px-4 py-2.5">Receipt No</th>
                                    <th className="px-4 py-2.5">Payment Date</th>
                                    <th className="px-4 py-2.5">Mode</th>
                                    <th className="px-4 py-2.5">Amount</th>
                                    <th className="px-4 py-2.5 text-right">Receipt</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                  {Array.isArray(fee.payments) && fee.payments.length > 0 ? (
                                    fee.payments.map((pay, idx) => (
                                      <tr key={pay._id || idx} className="hover:bg-slate-50">
                                        <td className="px-4 py-2.5 font-mono font-semibold text-slate-800">
                                          {pay.receiptNo || `PAY-${idx + 1}`}
                                        </td>
                                        <td className="px-4 py-2.5 text-slate-600">
                                          {pay.paymentDate ? moment(pay.paymentDate).format("DD MMM YYYY") : "N/A"}
                                        </td>
                                        <td className="px-4 py-2.5 text-slate-600">{pay.paymentMode || "Cash"}</td>
                                        <td className="px-4 py-2.5 font-semibold text-emerald-700">
                                          {formatINR(pay.amount)}
                                        </td>
                                        <td className="px-4 py-2.5 text-right">
                                          <button
                                            type="button"
                                            onClick={() => handleViewReceipt(fee._id, pay._id || idx)}
                                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-semibold cursor-pointer"
                                          >
                                            <Receipt size={12} /> View Receipt
                                          </button>
                                        </td>
                                      </tr>
                                    ))
                                  ) : (
                                    <tr>
                                      <td colSpan="5" className="px-4 py-4 text-center text-slate-400">
                                        No payment installments recorded yet.
                                      </td>
                                    </tr>
                                  )}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  {/* NOTICES TAB */}
                  {activeTab === "notices" && (
                    <div className="space-y-3">
                      {notices.length > 0 ? (
                        notices.map((n) => (
                          <div key={n._id} className="p-4 rounded-xl border border-slate-200 bg-slate-50/60">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <h4 className="font-bold text-slate-900 text-sm">{n.notice_title || n.title || n.Title}</h4>
                              <span className="text-[11px] text-slate-500">
                                {n.publish_date || n.createdAt ? moment(n.publish_date || n.createdAt).format("DD MMM YYYY") : ""}
                              </span>
                            </div>
                            <p className="text-xs text-slate-600 mt-1.5 whitespace-pre-line">
                              {n.description || n.Description}
                            </p>
                          </div>
                        ))
                      ) : (
                        <div className="py-10 text-center text-xs text-slate-400">
                          No notices published for students at the moment.
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </main>
      </div>

      {/* Fee Receipt Modal */}
      {receiptModal.open && (
        <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full border border-slate-200 shadow-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div className="flex items-center gap-2 font-bold text-sm text-slate-900">
                <FileText size={16} /> Fee Payment Receipt
              </div>
              <button
                type="button"
                onClick={() => setReceiptModal({ open: false, data: null, loading: false })}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X size={16} />
              </button>
            </div>
            <div className="p-5 text-xs space-y-3">
              {receiptModal.loading ? (
                <div className="py-8 text-center text-slate-500">Loading receipt...</div>
              ) : receiptModal.data ? (
                <>
                  <div className="flex justify-between"><span className="text-slate-500">Receipt No:</span><span className="font-mono font-bold">{receiptModal.data.receiptNo}</span></div>
                  <div className="flex justify-between"><span className="text-slate-500">Student:</span><span className="font-semibold">{receiptModal.data.studentName}</span></div>
                  <div className="flex justify-between"><span className="text-slate-500">Course:</span><span className="font-semibold">{receiptModal.data.courseName}</span></div>
                  <div className="flex justify-between"><span className="text-slate-500">Payment Date:</span><span>{receiptModal.data.paymentDate ? moment(receiptModal.data.paymentDate).format("DD MMM YYYY") : "N/A"}</span></div>
                  <div className="flex justify-between"><span className="text-slate-500">Payment Mode:</span><span>{receiptModal.data.paymentMode}</span></div>
                  <div className="flex justify-between border-t border-slate-200 pt-2.5"><span className="font-bold">Amount Paid:</span><span className="font-bold text-emerald-700">{formatINR(receiptModal.data.amountPaid)}</span></div>
                  <div className="flex justify-between"><span className="text-slate-500">Remaining Balance:</span><span className="font-semibold">{formatINR(receiptModal.data.remainingBalance)}</span></div>
                  <div className="pt-3 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white font-semibold cursor-pointer"
                    >
                      <Printer size={13} /> Print
                    </button>
                  </div>
                </>
              ) : (
                <div className="py-6 text-center text-rose-500">Unable to load receipt details.</div>
              )}
            </div>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}

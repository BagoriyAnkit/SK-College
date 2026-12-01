import React from "react";
import { act } from "react";
import { createRoot } from "react-dom/client";
import ExamMarksModal from "./ExamMarksModal";
import Swal from "sweetalert2";
import {
  GetExamMarks,
  GetExamEligibleStudents,
  AddStudentMarks,
  UpdateStudentMarks,
  DeleteStudentMarks,
} from "../../../Service/admin/Exam";

jest.mock("../../../Service/admin/Exam", () => ({
  GetExamMarks: jest.fn(),
  GetExamEligibleStudents: jest.fn(),
  AddStudentMarks: jest.fn(),
  UpdateStudentMarks: jest.fn(),
  DeleteStudentMarks: jest.fn(),
}));

jest.mock("./MarksheetModal", () => () => null);

jest.mock("sweetalert2", () => ({
  fire: jest.fn(),
}));

const setReactValue = (el, value) => {
  const proto =
    el.tagName === "SELECT"
      ? window.HTMLSelectElement.prototype
      : window.HTMLInputElement.prototype;
  const descriptor = Object.getOwnPropertyDescriptor(proto, "value");
  descriptor.set.call(el, value);
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.dispatchEvent(new Event("change", { bubbles: true }));
};

describe("ExamMarksModal - Course & Batch Filtered Student Dropdown", () => {
  let container = null;
  let root = null;

  const mockExam = {
    _id: "exam_eee_1",
    examName: "B.Tech EEE Mid-Term",
    subject: "Electric Circuits",
    course: { _id: "course_eee", courseName: "B.Tech Electrical Engineering" },
    courseName: "B.Tech Electrical Engineering",
    batch: { _id: "batch_eee_a", batchName: "B.Tech EEE 2024-28 (A)" },
    batchName: "B.Tech EEE 2024-28 (A)",
    maxMarks: 100,
    minMarks: 33,
  };

  const eligibleEeeStudent1 = {
    _id: "stu_eee_1",
    StudentName: "Aarav Sharma",
    rollNumber: "EEE-001",
    course: { _id: "course_eee", courseName: "B.Tech Electrical Engineering" },
    batch: { _id: "batch_eee_a", batchName: "B.Tech EEE 2024-28 (A)" },
  };

  const eligibleEeeStudent2 = {
    _id: "stu_eee_2",
    StudentName: "Priya Verma (Test)",
    rollNumber: "EEE-002",
    Course: "course_eee",
    batch: "batch_eee_a",
  };

  const wrongCourseStudent = {
    _id: "stu_it_1",
    StudentName: "Sneha Patel",
    rollNumber: "IT-001",
    course: { _id: "course_it", courseName: "B.Tech IT" },
    batch: { _id: "batch_eee_a", batchName: "B.Tech EEE 2024-28 (A)" },
  };

  const wrongBatchStudent = {
    _id: "stu_eee_b",
    StudentName: "Rohan Mehta",
    rollNumber: "EEE-B-001",
    course: { _id: "course_eee", courseName: "B.Tech Electrical Engineering" },
    batch: { _id: "batch_eee_b", batchName: "B.Tech EEE 2024-28 (B)" },
  };

  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    localStorage.setItem("adminUser", JSON.stringify({ role: "admin" }));

    GetExamMarks.mockResolvedValue({
      status: true,
      data: [
        {
          _id: "mark_1",
          student: eligibleEeeStudent1,
          studentName: "Aarav Sharma",
          rollNumber: "EEE-001",
          marksObtained: 88,
          maxMarks: 100,
          percentage: 88,
          grade: "A",
          status: "Pass",
          remarks: "Good",
        },
      ],
      summary: {
        totalStudents: 1,
        passed: 1,
        failed: 0,
        highestMarks: 88,
        avgPercentage: 88,
      },
      eligibleStudents: [
        eligibleEeeStudent1,
        eligibleEeeStudent2,
        wrongCourseStudent,
        wrongBatchStudent,
      ],
    });
    AddStudentMarks.mockResolvedValue({ status: true, data: {} });
    UpdateStudentMarks.mockResolvedValue({ status: true, data: {} });
    DeleteStudentMarks.mockResolvedValue({ status: true });
    Swal.fire.mockResolvedValue({ isConfirmed: true });
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    container = null;
    localStorage.clear();
    jest.clearAllMocks();
  });

  it("only shows ungraded students belonging to the exam's Course and Batch, never other courses/batches", async () => {
    await act(async () => {
      root.render(<ExamMarksModal open={true} onClose={() => {}} exam={mockExam} />);
    });
    await act(async () => {
      await Promise.resolve();
    });

    expect(GetExamMarks).toHaveBeenCalledWith("exam_eee_1");

    const studentSelect = container.querySelector("select");
    const optionValues = Array.from(studentSelect.querySelectorAll("option")).map((o) => o.value);
    const optionTexts = Array.from(studentSelect.querySelectorAll("option")).map((o) => o.textContent);

    expect(optionValues).toEqual(["", "stu_eee_2"]);
    expect(optionTexts).toEqual([
      "-- Choose Student --",
      "Priya Verma (Test) (Roll: EEE-002)",
    ]);
    expect(optionTexts.join(" ")).not.toContain("Sneha Patel");
    expect(optionTexts.join(" ")).not.toContain("Rohan Mehta");
    expect(optionTexts.join(" ")).not.toContain("Aarav Sharma");
  });

  it("supports Add Marks and Update Marks flows cleanly", async () => {
    await act(async () => {
      root.render(<ExamMarksModal open={true} onClose={() => {}} exam={mockExam} />);
    });
    await act(async () => {
      await Promise.resolve();
    });

    // 1. Add Marks for eligible ungraded student
    const studentSelect = container.querySelector("select");
    const marksInput = container.querySelector('input[type="number"]');
    const remarksInput = container.querySelector('input[type="text"]');

    await act(async () => {
      setReactValue(studentSelect, "stu_eee_2");
      setReactValue(marksInput, "82");
      setReactValue(remarksInput, "Well done");
    });

    const form = container.querySelector("form");
    await act(async () => {
      form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
    await act(async () => {
      await Promise.resolve();
    });

    expect(AddStudentMarks).toHaveBeenCalledWith("exam_eee_1", {
      studentId: "stu_eee_2",
      marksObtained: 82,
      maxMarks: 100,
      remarks: "Well done",
    });

    // 2. Edit Marks for graded student
    const editButton = container.querySelector('button[title="Edit Marks"]');
    await act(async () => {
      editButton.click();
    });

    const updatedMarksInput = container.querySelector('input[type="number"]');
    await act(async () => {
      setReactValue(updatedMarksInput, "94");
    });

    await act(async () => {
      form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
    await act(async () => {
      await Promise.resolve();
    });

    expect(UpdateStudentMarks).toHaveBeenCalledWith("exam_eee_1", "mark_1", {
      marksObtained: 94,
      maxMarks: 100,
      remarks: "Good",
    });
  });

  it("does not fall back to all students when all eligible students are graded", async () => {
    GetExamMarks.mockResolvedValueOnce({
      status: true,
      data: [
        {
          _id: "mark_1",
          student: eligibleEeeStudent1,
          studentName: "Aarav Sharma",
          rollNumber: "EEE-001",
          marksObtained: 88,
          maxMarks: 100,
          percentage: 88,
          grade: "A",
          status: "Pass",
        },
      ],
      summary: { totalStudents: 1, passed: 1, failed: 0, highestMarks: 88, avgPercentage: 88 },
      eligibleStudents: [eligibleEeeStudent1],
    });

    await act(async () => {
      root.render(<ExamMarksModal open={true} onClose={() => {}} exam={mockExam} />);
    });
    await act(async () => {
      await Promise.resolve();
    });

    const studentSelect = container.querySelector("select");
    const options = Array.from(studentSelect.querySelectorAll("option"));
    expect(options.map((o) => o.value)).toEqual(["", ""]);
    expect(options[1].disabled).toBe(true);
    expect(options[1].textContent).toContain("All eligible students have been graded");
  });

  it("supports Delete Marks and clears stale students when switching exams", async () => {
    await act(async () => {
      root.render(<ExamMarksModal open={true} onClose={() => {}} exam={mockExam} />);
    });
    await act(async () => {
      await Promise.resolve();
    });

    // Delete graded student's marks
    const deleteBtn = container.querySelector('button[title="Delete Marks"]');
    expect(deleteBtn).not.toBeNull();
    await act(async () => {
      deleteBtn.click();
    });
    await act(async () => {
      await Promise.resolve();
    });
    expect(DeleteStudentMarks).toHaveBeenCalledWith("exam_eee_1", "mark_1");

    // Switch to a different exam (IT exam)
    const mockItExam = {
      _id: "exam_it_1",
      examName: "B.Tech IT Mid-Term",
      subject: "DSA",
      course: { _id: "course_it", courseName: "B.Tech IT" },
      courseName: "B.Tech IT",
      batch: { _id: "batch_it_1", batchName: "B.Tech IT 2024-28" },
      batchName: "B.Tech IT 2024-28",
      maxMarks: 100,
      minMarks: 33,
    };
    const itStudent = {
      _id: "stu_it_99",
      StudentName: "IT Only Student",
      rollNumber: "IT-099",
      course: { _id: "course_it", courseName: "B.Tech IT" },
      batch: { _id: "batch_it_1", batchName: "B.Tech IT 2024-28" },
    };

    GetExamMarks.mockResolvedValueOnce({
      status: true,
      data: [],
      summary: { totalStudents: 0, passed: 0, failed: 0, highestMarks: 0, avgPercentage: 0 },
      eligibleStudents: [itStudent, eligibleEeeStudent2],
    });

    await act(async () => {
      root.render(<ExamMarksModal open={true} onClose={() => {}} exam={mockItExam} />);
    });
    await act(async () => {
      await Promise.resolve();
    });

    expect(GetExamMarks).toHaveBeenCalledWith("exam_it_1");
    const studentSelect = container.querySelector("select");
    const optionValues = Array.from(studentSelect.querySelectorAll("option")).map((o) => o.value);
    const optionTexts = Array.from(studentSelect.querySelectorAll("option")).map((o) => o.textContent);

    expect(optionValues).toEqual(["", "stu_it_99"]);
    expect(optionTexts.join(" ")).toContain("IT Only Student");
    expect(optionTexts.join(" ")).not.toContain("Priya Verma");
  });
});

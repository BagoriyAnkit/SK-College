import React from "react";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import Add from "./add";
import { AddStudent } from "../../../Service/admin/collage";
import { ViewAllCourse } from "../../../Service/admin/Course";
import { ViewAllBatch } from "../../../Service/admin/Batch";
import { ViewAllDepartment } from "../../../Service/admin/Department";

jest.mock("../../../Service/admin/collage", () => ({
  AddStudent: jest.fn(),
}));

jest.mock("../../../Service/admin/Course", () => ({
  ViewAllCourse: jest.fn(),
}));

jest.mock("../../../Service/admin/Batch", () => ({
  ViewAllBatch: jest.fn(),
}));

jest.mock("../../../Service/admin/Department", () => ({
  ViewAllDepartment: jest.fn(),
}));

jest.mock("sweetalert2", () => ({
  fire: jest.fn(),
}));

const setReactInputValue = (el, value) => {
  const proto =
    el.tagName === "SELECT"
      ? window.HTMLSelectElement.prototype
      : window.HTMLInputElement.prototype;
  const descriptor = Object.getOwnPropertyDescriptor(proto, "value");
  descriptor.set.call(el, value);
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.dispatchEvent(new Event("change", { bubbles: true }));
};

describe("Admin Add Student Form - Course Dropdown", () => {
  let container = null;
  let root = null;

  const mockCourses = [
    { _id: "6a6d8d5d5707f4379f2cb653", courseName: "Bachelor of Computer Applications (BCA)", status: "Active" },
    { _id: "6a6d8dce5707f4379f2cb654", courseName: "Bachelor of Commerce (B.Com)", status: "Active" },
    { _id: "6a6d8edb5707f4379f2cb657", courseName: "Bachelor of Business Administration (BBA)", status: "Inactive" },
  ];

  const mockBatches = [
    { _id: "batch_1", batchName: "BCA 2026-29", session: "2026-2029" },
  ];

  const mockDepartments = [
    { _id: "dept_1", DepartmentName: "Computer Science", DepartmentCode: "CS" },
  ];

  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);

    ViewAllCourse.mockResolvedValue({ status: true, data: mockCourses });
    ViewAllBatch.mockResolvedValue({ status: true, data: mockBatches });
    ViewAllDepartment.mockResolvedValue({ status: true, data: mockDepartments });
    AddStudent.mockResolvedValue({ data: { status: true } });
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    container = null;
    jest.clearAllMocks();
  });

  it("renders Course dropdown with active course names and saves selected Course MongoDB ID", async () => {
    await act(async () => {
      root.render(
        <MemoryRouter>
          <Add />
        </MemoryRouter>
      );
    });

    // Wait for async metadata promises to flush
    await act(async () => {
      await Promise.resolve();
    });

    expect(ViewAllCourse).toHaveBeenCalledWith(1, 100);

    const courseSelect = container.querySelector('select[name="Course"]');
    const courseTextInput = container.querySelector('input[name="Course"]');
    expect(courseSelect).not.toBeNull();
    expect(courseTextInput).toBeNull();

    const options = Array.from(courseSelect.querySelectorAll("option"));
    expect(options.map((o) => o.textContent)).toEqual([
      "Select Course",
      "Bachelor of Computer Applications (BCA)",
      "Bachelor of Commerce (B.Com)",
    ]);
    expect(options.map((o) => o.value)).toEqual([
      "",
      "6a6d8d5d5707f4379f2cb653",
      "6a6d8dce5707f4379f2cb654",
    ]);

    // Verify Batch dropdown remains intact
    const batchSelect = container.querySelector('select[name="batch"]');
    expect(batchSelect).not.toBeNull();
    expect(Array.from(batchSelect.querySelectorAll("option")).map((o) => o.value)).toEqual([
      "",
      "batch_1",
    ]);

    await act(async () => {
      setReactInputValue(courseSelect, "6a6d8d5d5707f4379f2cb653");
      setReactInputValue(batchSelect, "batch_1");
      setReactInputValue(container.querySelector('input[name="StudentName"]'), "Jane Doe");
      setReactInputValue(container.querySelector('input[name="Phonenumber"]'), "9876543210");
      setReactInputValue(container.querySelector('input[name="email"]'), "jane.doe@example.com");
      setReactInputValue(container.querySelector('input[name="dob"]'), "2004-01-10");
      setReactInputValue(container.querySelector('input[name="address"]'), "42 College Road");
    });

    const form = container.querySelector("form");
    await act(async () => {
      form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
    await act(async () => {
      await Promise.resolve();
    });

    expect(AddStudent).toHaveBeenCalledTimes(1);
    expect(AddStudent).toHaveBeenCalledWith(
      expect.objectContaining({
        Course: "6a6d8d5d5707f4379f2cb653",
        batch: "batch_1",
        StudentName: "Jane Doe",
      })
    );
  });
});

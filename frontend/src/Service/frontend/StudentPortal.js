import axios from "axios";
import { API_url } from "../../config/config";

export const GetMyStudentProfile = async () => {
  const res = await axios.get(`${API_url}/student-portal/profile`);
  return res.data;
};

export const GetMyStudentResults = async () => {
  const res = await axios.get(`${API_url}/student-portal/results`);
  return res.data;
};

export const GetMyStudentFees = async () => {
  const res = await axios.get(`${API_url}/student-portal/fees`);
  return res.data;
};

export const GetMyStudentFeeReceipt = async (feeId, paymentId) => {
  const res = await axios.get(`${API_url}/student-portal/fees/${feeId}/receipt/${paymentId}`);
  return res.data;
};

export const GetMyStudentNotices = async () => {
  const res = await axios.get(`${API_url}/student-portal/notices`);
  return res.data;
};

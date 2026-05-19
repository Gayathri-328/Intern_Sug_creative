import axios from 'axios';

const getApiBaseUrl = () => {
  const { protocol, hostname } = window.location;

  // In development, the React app may run on any port (3000, 3001, etc.).
  // Always direct API traffic to the backend on port 5000 when running locally.
  if (process.env.NODE_ENV === 'development') {
    return `http://${hostname}:5000/api`;
  }

  return `${protocol}//${window.location.host}/api`;
};

const API_BASE_URL = getApiBaseUrl();

export const registerUser = async (formData) => {
  const response = await axios.post(`${API_BASE_URL}/auth/register`, formData);
  return response.data;
};

export const loginUser = async (registrationNumber, password) => {
  const response = await axios.post(`${API_BASE_URL}/auth/login`, {
    registrationNumber,
    password
  });
  return response.data;
};

export const getUserDetails = async (registrationNumber) => {
  const response = await axios.get(`${API_BASE_URL}/auth/user/${registrationNumber}`);
  return response.data;
};

export const verifyAndAllocateUser = async (registrationNumber) => {
  const response = await axios.post(`${API_BASE_URL}/auth/verify-and-allocate`, {
    registrationNumber
  });
  return response.data;
};

export const manualAllocateUser = async (registrationNumber, block, floor, labName, systemNumber) => {
  const response = await axios.post(`${API_BASE_URL}/auth/manual-allocate`, {
    registrationNumber,
    block,
    floor,
    labName,
    systemNumber
  });
  return response.data;
};


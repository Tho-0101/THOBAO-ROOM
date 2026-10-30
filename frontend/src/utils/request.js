
import axios from "axios";

const request = axios.create({
  baseURL: "http://localhost/qlphongtro_thobao/backend",
  timeout: 10000,
});

export default request;

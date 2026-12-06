
import { io } from "socket.io-client";

const socket = io("http://localhost:5000", {
  autoConnect: false,
  auth: (callback) => {
    const token = localStorage.getItem("token");

    callback({
      token
    });
  }
});

export default socket;

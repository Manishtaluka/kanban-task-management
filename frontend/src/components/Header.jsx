
import { useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";

import { logout } from "../features/auth/authSlice";

function Header() {
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const user = useSelector((state) => state.auth.user);

  const handleLogout = () => {
    dispatch(logout());
    navigate("/login");
  };

  return (
    <header className="flex items-center justify-between bg-white px-6 py-4 shadow">
      <h1 className="text-xl font-bold text-blue-600">
        Task Management
      </h1>

      <div className="flex items-center gap-4">
        <span>{user?.email}</span>

        <button
          onClick={handleLogout}
          className="rounded bg-red-500 px-4 py-2 text-white hover:bg-red-600"
        >
          Logout
        </button>
        <button
  onClick={() => navigate("/analytics")}
  className="px-4 py-2 rounded bg-blue-600 text-white"
>
  Analytics
</button>
      </div>
    </header>
  );
}

export default Header;

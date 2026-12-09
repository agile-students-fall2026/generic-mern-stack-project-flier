import home from "../assets/home-40px-black.svg";
import list from "../assets/list-view-40px-black.svg";
import calendar from "../assets/calendar-view-40px-black.svg";
import PLACEHOLDER_PROFILE_PHOTO from "../assets/profile-placeholder.svg";
import add from "../assets/add-box-40px-black.svg";
import { NavLink } from "react-router-dom";
import { useCurrentUser } from "../hooks/useCurrentUser";
import "./NavBar.css";

const navIconClass = "size-10 shrink-0 object-contain";

export default function NavBar() {
  const { user } = useCurrentUser();

  return (
    <nav className="flex w-full items-center justify-center m-auto bg-(--parchment) fixed bottom-0 inset-shadow-sm">
      <div className="flex justify-between w-full items-center">
        <NavLink to="/home" className={({isActive}) => `navlink ${isActive ? "active" : ""}`}>
          <img src={home} alt="" className={navIconClass}/>
        </NavLink>
        <NavLink to="/organizations" className={({isActive}) => `navlink ${isActive ? "active" : ""}`}>
          <img src={list} alt="" className={navIconClass}/>
        </NavLink>
        <NavLink to="/add-flyer" className={({isActive}) => `navlink ${isActive ? "active" : ""}`}>
          <img src={add} alt="" className={navIconClass}/>
        </NavLink>
        <NavLink to="/calendar" className={({isActive}) => `navlink ${isActive ? "active" : ""}`}>
          <img src={calendar} alt="" className={navIconClass}/>
        </NavLink>
        <NavLink to="/profile" className={({isActive}) => `navlink ${isActive ? "active" : ""}`}>
          <img
            src={user?.profilePicture || PLACEHOLDER_PROFILE_PHOTO}
            alt="Profile"
            className="size-10 shrink-0 overflow-hidden rounded-full border-2 border-(--soft-black) object-cover aspect-square"
          />
        </NavLink>
      </div>
    </nav>
  );
}

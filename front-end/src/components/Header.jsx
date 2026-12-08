import logo from "../assets/flier-logo-title.svg";
import home from "../assets/home-40px-black.svg";
import notifications from "../assets/notifications-40px-black.svg";
import { Link, useLocation } from "react-router-dom";
import { useUnreadNotificationCount } from "../hooks/useNotifications";

export default function Header() {
  const { pathname } = useLocation();
  const unreadCount = useUnreadNotificationCount(pathname);

  return (
    <header className="flex items-center justify-center mx-auto relative w-full h-24 bg-(--paper)">
        <Link to="/home" className="absolute left-4 bottom-2">
          <img src={home} alt="Home" className="w-8"/>
        </Link>
        <Link to="/home" className="w-54">
          <img src={logo} alt="Flier logo: origami-style bird shaped like a paper plane, with text: Flier"/>
        </Link>
        <Link
          to="/notifications"
          aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : "Notifications"}
          className="absolute right-4 bottom-2"
        >
          <img src={notifications} alt="" className="w-8"/>
          {unreadCount > 0 ? (
            <span
              className="absolute top-0.5 right-0.5 size-2.5 rounded-full bg-(--nyu-indigo) ring-2 ring-(--paper)"
              aria-hidden="true"
            />
          ) : null}
        </Link>
    </header>
  );
}

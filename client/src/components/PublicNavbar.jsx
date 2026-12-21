import { Link } from "react-router-dom";
import { LayoutDashboard, LogIn, UserPlus } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { Button } from "./ui";
import Logo from "./Logo";

export default function PublicNavbar() {
  const { user } = useAuth();

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-2.5">
          <Logo size={38} />
          <div className="leading-tight">
            <p className="text-base font-bold text-slate-900">EventSphere</p>
            <p className="text-[10px] font-medium uppercase tracking-wider text-slate-500">
              Expo Management
            </p>
          </div>
        </Link>

        <nav className="hidden items-center gap-8 text-sm font-medium text-slate-600 md:flex">
          <a href="#features" className="transition hover:text-indigo-600">
            Features
          </a>
          <a href="#expos" className="transition hover:text-indigo-600">
            Upcoming Expos
          </a>
          <a href="#gallery" className="transition hover:text-indigo-600">
            Gallery
          </a>
          <a href="#roles" className="transition hover:text-indigo-600">
            For Everyone
          </a>
        </nav>

        <div className="flex items-center gap-2">
          {user ? (
            <Link to="/app">
              <Button size="sm">
                <LayoutDashboard size={14} /> Dashboard
              </Button>
            </Link>
          ) : (
            <>
              <Link to="/login">
                <Button variant="ghost" size="sm">
                  <LogIn size={14} /> Log in
                </Button>
              </Link>
              <Link to="/register">
                <Button size="sm">
                  <UserPlus size={14} /> Sign up
                </Button>
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

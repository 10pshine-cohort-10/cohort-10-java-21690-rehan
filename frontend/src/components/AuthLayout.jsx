import BrandPanel from "./BrandPanel";
import Logo from "./Logo";
import ThemeToggle from "./ThemeToggle";

const CURRENT_YEAR = new Date().getFullYear();

function AuthLayout({ children }) {
  return (
    <div className="auth-page">
      <BrandPanel />
      <main className="side">
        <div className="side-top-toggle">
          <ThemeToggle />
        </div>
        <div className="box">
          <div className="box-brand">
            <Logo size={55} withWordmark />
          </div>
          {children}
        </div>
        <p className="auth-footer">
          © {CURRENT_YEAR} Contact Management System
        </p>
      </main>
    </div>
  );
}

export default AuthLayout;

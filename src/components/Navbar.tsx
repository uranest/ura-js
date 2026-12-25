import Ura, { useNavigate, useRoute } from "ura";
import { initMotion } from "@/services/motion.js";

const GITHUB = "https://github.com/mohammedhrima/UraJS";

function Navbar() {
  const { navigate } = useNavigate();
  const { path } = useRoute();
  const cine = path === "/" || path === "/home";
  return (
    <>
      <exec call={initMotion} />
      <header className={cine ? "nav nav-cine" : "nav"}>
        <div className="nav-brand" onclick={() => navigate("/home")}>
          <span className="brand-ura">Ura</span>
          <span className="brand-js">JS</span>
        </div>
        <nav className="nav-links">
          <a className="nav-link" href={GITHUB} target="_blank">
            GitHub
          </a>
        </nav>
      </header>
    </>
  );
}

export default Navbar;

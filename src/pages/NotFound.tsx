import { Link } from 'react-router-dom';

export function NotFound() {
  return (
    <>
      <h1>Page not found</h1>
      <p className="lede">That address does not match a page in CodePath Academy.</p>
      <div className="btns">
        <Link className="btn" to="/dashboard">Go to the dashboard</Link>
        <Link className="btn alt" to="/learn">Browse learning paths</Link>
      </div>
    </>
  );
}

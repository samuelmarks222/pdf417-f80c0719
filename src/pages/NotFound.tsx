import { Link, useLocation } from "react-router-dom";
import { useEffect } from "react";

const NotFound = () => {
  const location = useLocation();

  useEffect(() => {
    console.error("404 Error: User attempted to access non-existent route:", location.pathname);
  }, [location.pathname]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted px-6">
      <div className="text-center">
        <p className="text-sm font-bold uppercase tracking-[0.18em] text-primary">PDF417.LIVE</p>
        <h1 className="mb-3 mt-3 text-4xl font-bold">Page not found</h1>
        <p className="mb-5 text-xl text-muted-foreground">The page you requested does not exist.</p>
        <Link to="/" className="text-primary underline hover:text-primary/90">Return to PDF417.LIVE</Link>
      </div>
    </div>
  );
};

export default NotFound;

import React from "react";

const AuthLayout = ({ children }: { children: React.ReactNode }) => {
  return <div className="min-h-screen bg-[#0a0a0a] text-[#f2f2f2]">{children}</div>;
};

export default AuthLayout;

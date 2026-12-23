import React, { useState } from "react";
import { Outlet } from "react-router-dom";
import { OrganizerSidebar } from "./OrganizerSidebar";
import { OrganizerHeader } from "./OrganizerHeader";

export const OrganizerLayout: React.FC = () => {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[#0b0b0c] text-neutral-100 selection:bg-[#E8202A] selection:text-white">
      {/* Sidebar with Desktop Collapse + Mobile Drawer */}
      <OrganizerSidebar
        collapsed={collapsed}
        setCollapsed={setCollapsed}
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
      />

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col overflow-hidden">
        <OrganizerHeader onOpenMobileSidebar={() => setMobileOpen(true)} />
        <main id="main" className="flex-1 overflow-y-auto px-4 py-8 sm:px-8 sm:py-10">
          <div className="mx-auto max-w-7xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};

export default OrganizerLayout;
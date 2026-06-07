import React, { createContext, useContext, useState, useEffect, ReactNode } from "react";

export interface ActiveOrgContext {
  activeOrgId: number | null;
  activeTeamId: number | null;
  setActiveOrgId: (id: number | null) => void;
  setActiveTeamId: (id: number | null) => void;
}

const OrgContext = createContext<ActiveOrgContext>({
  activeOrgId: null,
  activeTeamId: null,
  setActiveOrgId: () => {},
  setActiveTeamId: () => {},
});

export function OrgProvider({ children }: { children: ReactNode }) {
  const [activeOrgId, setActiveOrgIdState] = useState<number | null>(() => {
    const stored = localStorage.getItem("noversa_active_org");
    return stored ? parseInt(stored, 10) : null;
  });
  const [activeTeamId, setActiveTeamIdState] = useState<number | null>(() => {
    const stored = localStorage.getItem("noversa_active_team");
    return stored ? parseInt(stored, 10) : null;
  });

  const setActiveOrgId = (id: number | null) => {
    setActiveOrgIdState(id);
    setActiveTeamIdState(null);
    if (id === null) {
      localStorage.removeItem("noversa_active_org");
      localStorage.removeItem("noversa_active_team");
    } else {
      localStorage.setItem("noversa_active_org", String(id));
      localStorage.removeItem("noversa_active_team");
    }
  };

  const setActiveTeamId = (id: number | null) => {
    setActiveTeamIdState(id);
    if (id === null) {
      localStorage.removeItem("noversa_active_team");
    } else {
      localStorage.setItem("noversa_active_team", String(id));
    }
  };

  return (
    <OrgContext.Provider value={{ activeOrgId, activeTeamId, setActiveOrgId, setActiveTeamId }}>
      {children}
    </OrgContext.Provider>
  );
}

export function useOrgContext() {
  return useContext(OrgContext);
}

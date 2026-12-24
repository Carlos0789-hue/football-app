"use client";

import { createContext, useContext } from "react";

const JerseyContext = createContext("black");

/** The jersey every footballer below wears: the one of the team on screen. */
export const TeamJersey = JerseyContext.Provider;
export const useTeamJersey = () => useContext(JerseyContext);

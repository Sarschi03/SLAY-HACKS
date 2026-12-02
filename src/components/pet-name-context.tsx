"use client";
import { createContext, useContext } from "react";
import { DEFAULT_PET_NAME } from "@/lib/pet";

export const PetNameContext = createContext(DEFAULT_PET_NAME);
export function usePetName() {
  return useContext(PetNameContext);
}

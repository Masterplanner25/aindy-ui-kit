/**
 * The hooks' public types (runtime TECH_DEBT PLATFORM-TYPECHECK-1).
 *
 * The contexts are JavaScript. Before 2.1.2, TypeScript inferred `useAuth(): never` and
 * `useSystem(): never` from `createContext(null)` plus the hooks' null checks, and the kit
 * published those declarations. `never` accepts any property access, so a consumer's
 * misspelt field type-checked, and an ordinary usage test could not have caught it.
 *
 * The checks below are TYPE assertions: `npx tsc --noEmit` (CI's type-check step) fails if
 * a hook returns `never` again or loses a field consumers read. The `it` blocks only give
 * vitest something to run.
 */
import { describe, expect, it } from "vitest";

import { useAuth, useSystem } from "../index.ts";
import type { AuthContextValue, SystemContextValue } from "../index.ts";

type IsNever<T> = [T] extends [never] ? true : false;
type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2
  ? true
  : false;

// Each line fails to compile if the assertion is false.
const authIsNotNever: IsNever<ReturnType<typeof useAuth>> = false;
const systemIsNotNever: IsNever<ReturnType<typeof useSystem>> = false;
const authIsTheExportedType: Equal<ReturnType<typeof useAuth>, AuthContextValue> = true;
const systemIsTheExportedType: Equal<ReturnType<typeof useSystem>, SystemContextValue> = true;

// The fields aindy-runtime's platform UI reads.
const email: Equal<NonNullable<AuthContextValue["user"]>["email"], string | undefined> = true;
const isAdmin: Equal<AuthContextValue["isAdmin"], boolean> = true;
const login: Equal<AuthContextValue["login"], (email: string, password: string) => Promise<string>> =
  true;
const logout: Equal<AuthContextValue["logout"], () => void> = true;
const bootMode: Equal<SystemContextValue["system"]["runtime"]["boot_mode"], string> = true;

describe("hook types", () => {
  it("are asserted at compile time", () => {
    expect([
      authIsNotNever,
      systemIsNotNever,
      authIsTheExportedType,
      systemIsTheExportedType,
      email,
      isAdmin,
      login,
      logout,
      bootMode,
    ]).toEqual([false, false, true, true, true, true, true, true, true]);
  });
});

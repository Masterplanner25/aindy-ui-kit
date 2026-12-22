import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { ApiError } from "../api/_core.js";
import { bootIdentity } from "../api/auth.js";
import { useAuth } from "./AuthContext";

/**
 * `system.runtime`: how the runtime booted. Fields the runtime adds later pass through.
 *
 * @typedef {object} SystemRuntime
 * @property {string} boot_mode e.g. "runtime-only"; "unknown" until the boot call returns.
 * @property {string} boot_profile
 * @property {string} boot_profile_source
 * @property {boolean} app_plugins_loaded
 * @property {number} app_plugin_count
 * @property {string} ui_mode
 * @property {string} default_route
 * @property {string} platform_home
 */

/**
 * @typedef {object} SystemStateSummary
 * @property {number} memory_count
 * @property {number} active_runs
 * @property {number | null} score
 * @property {number} active_flows
 */

/**
 * The identity-boot snapshot. Before the boot call returns it holds the empty defaults.
 *
 * @typedef {object} SystemSnapshot
 * @property {string | null} user_id
 * @property {unknown[]} memory
 * @property {unknown[]} runs
 * @property {unknown} metrics
 * @property {unknown[]} flows
 * @property {SystemRuntime} runtime
 * @property {SystemStateSummary} system_state
 */

/**
 * What `useSystem()` returns. Written out for the same reason as `AuthContextValue`:
 * 2.1.1 and earlier published `useSystem(): never`.
 *
 * @typedef {object} SystemContextValue
 * @property {SystemSnapshot} system
 * @property {import("react").Dispatch<import("react").SetStateAction<SystemSnapshot>>} setSystem
 * @property {() => void} clearSystem
 * @property {(overrideToken?: string | null) => Promise<unknown>} bootSystem
 *   Re-runs the identity boot and resolves with the runtime's raw boot payload.
 * @property {boolean} booting
 * @property {boolean} booted
 * @property {string} bootError
 */

/** @type {import("react").Context<SystemContextValue | null>} */
const SystemContext = createContext(/** @type {SystemContextValue | null} */ (null));

const EMPTY_SYSTEM = {
  user_id: null,
  memory: [],
  runs: [],
  metrics: null,
  flows: [],
  runtime: {
    boot_mode: "unknown",
    boot_profile: "unknown",
    boot_profile_source: "unknown",
    app_plugins_loaded: false,
    app_plugin_count: 0,
    ui_mode: "app-profile",
    default_route: "/dashboard",
    platform_home: "/platform/agent",
  },
  system_state: {
    memory_count: 0,
    active_runs: 0,
    score: null,
    active_flows: 0,
  },
};

export function SystemProvider({ children, skipBoot = false }) {
  const { token, logout } = useAuth();
  const [system, setSystem] = useState(EMPTY_SYSTEM);
  const [booting, setBooting] = useState(false);
  const [booted, setBooted] = useState(false);
  const [bootError, setBootError] = useState("");
  const lastBootedTokenRef = useRef(null);

  const clearSystem = () => {
    setSystem(EMPTY_SYSTEM);
    setBooted(false);
    setBootError("");
    lastBootedTokenRef.current = null;
  };

  const bootSystem = async (overrideToken = token) => {
    if (!overrideToken) {
      clearSystem();
      return EMPTY_SYSTEM;
    }

    setBooting(true);
    setBootError("");
    try {
      const result = await bootIdentity(overrideToken);
      setSystem({
        ...EMPTY_SYSTEM,
        ...result,
        memory: result?.memory || [],
        runs: result?.runs || [],
        flows: result?.flows || [],
        metrics: result?.metrics || null,
        runtime: {
          ...EMPTY_SYSTEM.runtime,
          ...(result?.runtime || {}),
        },
        system_state: {
          ...EMPTY_SYSTEM.system_state,
          ...(result?.system_state || {}),
        },
      });
      setBooted(true);
      lastBootedTokenRef.current = overrideToken;
      return result;
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to boot identity context.";
      setBootError(message);
      setBooted(false);
      if (error instanceof ApiError && error.status === 401) {
        logout();
      }
      throw error;
    } finally {
      setBooting(false);
    }
  };

  useEffect(() => {
    if (skipBoot) {
      if (!token) {
        clearSystem();
        return;
      }
      setBooted(true);
      setBootError("");
      lastBootedTokenRef.current = token;
      return;
    }
    if (!token) {
      clearSystem();
      return;
    }
    if (lastBootedTokenRef.current === token && booted) {
      return;
    }
    bootSystem(token).catch(() => {});
  }, [token, booted, skipBoot]);

  const value = useMemo(
    () => ({
      system,
      setSystem,
      clearSystem,
      bootSystem,
      booting,
      booted,
      bootError,
    }),
    [system, booting, booted, bootError],
  );

  return <SystemContext.Provider value={value}>{children}</SystemContext.Provider>;
}

/** @returns {SystemContextValue} */
export function useSystem() {
  const context = useContext(SystemContext);
  if (!context) {
    throw new Error("useSystem must be used within SystemProvider.");
  }
  return context;
}

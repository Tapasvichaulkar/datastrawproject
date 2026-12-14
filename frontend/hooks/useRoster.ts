
"use client";

import { useCallback, useState } from "react";
import { rosterAPI } from "@/lib/api";
import { getErrorMessage } from "@/lib/utils";
import type { Roster } from "@/types";

export function useRoster() {
  const [rosters, setRosters] = useState<Roster[]>([]);
  const [currentRoster, setCurrentRoster] =
    useState<Roster | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const fetchRosters = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await rosterAPI.getAll();
      const data = response.data.data;
      setRosters(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  const generateRoster = async (month: string) => {
    setLoading(true);
    setError("");

    try {
      const response = await rosterAPI.generate(month);
      const data = response.data.data as Roster;

      if (data) {
        setCurrentRoster(data);
      }

      await fetchRosters();
      return data;
    } catch (err) {
      setError(getErrorMessage(err));
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const validateRoster = async (id: string) => {
    setLoading(true);

    try {
      const response = await rosterAPI.validate(id);
      return response.data.data;
    } catch (err) {
      setError(getErrorMessage(err));
      throw err;
    } finally {
      setLoading(false);
    }
  };

  return {
    rosters,
    currentRoster,
    setCurrentRoster,
    loading,
    error,
    fetchRosters,
    generateRoster,
    validateRoster,
  };
}

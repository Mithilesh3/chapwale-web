"use client";

import { useEffect, useMemo, useState } from "react";
import { doc, onSnapshot, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "../lib/firebase";
import {
  buildRestaurantSettingsPayload,
  getDefaultRestaurantSettings,
  hasSettingsChanges,
  mapRestaurantSettings,
  uploadRestaurantLogo,
  validateRestaurantSettings,
  type RestaurantSettingsErrors,
  type RestaurantSettingsValues,
} from "../lib/admin/settings";

export type SaveState = "idle" | "unsaved" | "saving" | "saved";

type SavePayload = {
  values: RestaurantSettingsValues;
  logoFile: File | null;
  updatedBy: string;
};

type UseRestaurantSettingsValue = {
  values: RestaurantSettingsValues;
  loading: boolean;
  error: string | null;
  isConfigured: boolean;
  saveState: SaveState;
  isDirty: boolean;
  validationErrors: RestaurantSettingsErrors;
  setValues: (updater: (current: RestaurantSettingsValues) => RestaurantSettingsValues) => void;
  resetValues: () => void;
  saveValues: (payload: SavePayload) => Promise<void>;
};

function cloneValues(values: RestaurantSettingsValues): RestaurantSettingsValues {
  return JSON.parse(JSON.stringify(values)) as RestaurantSettingsValues;
}

export function useRestaurantSettings(): UseRestaurantSettingsValue {
  const defaults = getDefaultRestaurantSettings();
  const isConfigured = db !== null;

  const [values, setValuesState] = useState<RestaurantSettingsValues>(defaults);
  const [baseline, setBaseline] = useState<RestaurantSettingsValues>(defaults);
  const [loading, setLoading] = useState(isConfigured);
  const [runtimeError, setRuntimeError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<SaveState>("idle");

  useEffect(() => {
    if (!db) {
      return;
    }

    const settingsRef = doc(db, "settings", "restaurant");
    const unsubscribe = onSnapshot(
      settingsRef,
      (snapshot) => {
        const parsed = mapRestaurantSettings(snapshot.data());
        setBaseline(parsed);
        setValuesState(parsed);
        setLoading(false);
        setRuntimeError(null);
        setSaveState("idle");
      },
      () => {
        setRuntimeError("Unable to load restaurant settings.");
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  const isDirty = useMemo(() => hasSettingsChanges(baseline, values), [baseline, values]);

  const validationErrors = useMemo(() => validateRestaurantSettings(values), [values]);

  const error = useMemo(() => {
    if (!isConfigured) {
      return "Firestore is not configured.";
    }

    return runtimeError;
  }, [isConfigured, runtimeError]);

  const setValues = (updater: (current: RestaurantSettingsValues) => RestaurantSettingsValues) => {
    setValuesState((current) => {
      const next = updater(current);
      setSaveState(hasSettingsChanges(baseline, next) ? "unsaved" : "idle");
      return next;
    });
  };

  const resetValues = () => {
    setValuesState(cloneValues(baseline));
    setSaveState("idle");
  };

  const saveValues = async (payload: SavePayload) => {
    if (!db) {
      throw new Error("Firestore is not configured.");
    }

    setSaveState("saving");

    try {
      const nextValues = cloneValues(payload.values);

      if (payload.logoFile) {
        nextValues.logo = await uploadRestaurantLogo(payload.logoFile);
      }

      const settingsRef = doc(db, "settings", "restaurant");
      const updatePayload = buildRestaurantSettingsPayload(
        nextValues,
        serverTimestamp(),
        payload.updatedBy
      );

      await setDoc(settingsRef, updatePayload, { merge: true });
      setBaseline(nextValues);
      setValuesState(nextValues);
      setSaveState("saved");
    } catch (nextError) {
      setSaveState("unsaved");
      throw nextError;
    }
  };

  return {
    values,
    loading,
    error,
    isConfigured,
    saveState,
    isDirty,
    validationErrors,
    setValues,
    resetValues,
    saveValues,
  };
}

import { useCallback, useEffect, useRef, useState } from "react";
import type { MidiDeviceInfo } from "../types/piano";

interface UseWebMidiOptions {
  enabled: boolean;
  selectedInputId: string;
  velocitySensitive: boolean;
  defaultVelocity: number;
  onNoteOn: (midi: number, velocity: number) => void;
  onNoteOff: (midi: number) => void;
  onSetSustain: (down: boolean) => void;
  onPanicStop: () => void;
}

export interface UseWebMidiResult {
  supported: boolean;
  permissionDenied: boolean;
  devices: MidiDeviceInfo[];
  requestAccess: () => Promise<void>;
}

export function useWebMidi({
  enabled,
  selectedInputId,
  velocitySensitive,
  defaultVelocity,
  onNoteOn,
  onNoteOff,
  onSetSustain,
  onPanicStop,
}: UseWebMidiOptions): UseWebMidiResult {
  const supported =
    typeof navigator !== "undefined" &&
    typeof navigator.requestMIDIAccess === "function";

  const [devices, setDevices] = useState<MidiDeviceInfo[]>([]);
  const [permissionDenied, setPermissionDenied] = useState(false);

  const accessRef = useRef<MIDIAccess | null>(null);
  const sustainStateRef = useRef<boolean>(false);

  const callbacksRef = useRef({
    enabled,
    selectedInputId,
    velocitySensitive,
    defaultVelocity,
    onNoteOn,
    onNoteOff,
    onSetSustain,
    onPanicStop,
  });
  callbacksRef.current = {
    enabled,
    selectedInputId,
    velocitySensitive,
    defaultVelocity,
    onNoteOn,
    onNoteOff,
    onSetSustain,
    onPanicStop,
  };

  const handleMidiMessage = useCallback((event: MIDIMessageEvent) => {
    const cb = callbacksRef.current;
    if (!cb.enabled || !event.data || event.data.length < 2) return;

    const status = event.data[0] & 0xf0;
    const data1 = event.data[1];
    const data2 = event.data.length > 2 ? event.data[2] : 0;

    // Note On (0x90) — velocity 0 is treated as Note Off per MIDI spec
    if (status === 0x90) {
      if (data2 > 0) {
        const vel = cb.velocitySensitive
          ? Math.max(0.1, Math.min(1, data2 / 127))
          : cb.defaultVelocity;
        cb.onNoteOn(data1, vel);
      } else {
        cb.onNoteOff(data1);
      }
      return;
    }

    // Note Off (0x80)
    if (status === 0x80) {
      cb.onNoteOff(data1);
      return;
    }

    // Control Change (0xB0)
    if (status === 0xb0) {
      // CC 64: Sustain / Damper Pedal
      if (data1 === 64) {
        const down = data2 >= 64;
        if (down !== sustainStateRef.current) {
          sustainStateRef.current = down;
          cb.onSetSustain(down);
        }
        return;
      }

      // CC 120: All Sound Off, CC 123: All Notes Off
      if (data1 === 120 || data1 === 123) {
        sustainStateRef.current = false;
        cb.onPanicStop();
      }
    }
  }, []);

  const syncInputs = useCallback(
    (access: MIDIAccess) => {
      const list: MidiDeviceInfo[] = [];
      access.inputs.forEach((input) => {
        if (input.state === "connected") {
          list.push({
            id: input.id,
            name: input.name || "MIDI Device",
            manufacturer: input.manufacturer || "",
          });
        }
        const shouldListen =
          enabled &&
          input.state === "connected" &&
          (selectedInputId === "all" || selectedInputId === input.id);
        input.onmidimessage = shouldListen ? handleMidiMessage : null;
      });
      setDevices(list);
    },
    [enabled, selectedInputId, handleMidiMessage]
  );

  const requestAccess = useCallback(async () => {
    if (!supported) return;
    try {
      const access = await navigator.requestMIDIAccess({ sysex: false });
      accessRef.current = access;
      setPermissionDenied(false);
      syncInputs(access);
      access.onstatechange = () => {
        if (accessRef.current) {
          syncInputs(accessRef.current);
        }
      };
    } catch {
      setPermissionDenied(true);
    }
  }, [supported, syncInputs]);

  // Connect automatically when MIDI is enabled
  useEffect(() => {
    if (!supported || !enabled) {
      if (accessRef.current) {
        accessRef.current.inputs.forEach((input) => {
          input.onmidimessage = null;
        });
      }
      return;
    }

    if (accessRef.current) {
      syncInputs(accessRef.current);
      return;
    }

    void requestAccess();
  }, [supported, enabled, requestAccess, syncInputs]);

  // Re-bind listeners when target input changes
  useEffect(() => {
    if (accessRef.current) {
      syncInputs(accessRef.current);
    }
  }, [selectedInputId, enabled, syncInputs]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (accessRef.current) {
        accessRef.current.inputs.forEach((input) => {
          input.onmidimessage = null;
        });
        accessRef.current.onstatechange = null;
      }
    };
  }, []);

  return {
    supported,
    permissionDenied,
    devices,
    requestAccess,
  };
}

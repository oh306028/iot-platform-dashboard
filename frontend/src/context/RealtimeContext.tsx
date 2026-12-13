import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { HubConnection, HubConnectionBuilder, HubConnectionState, LogLevel } from '@microsoft/signalr';
import { useAuth } from './AuthContext';

export type RealtimeConnectionState = 'connected' | 'connecting' | 'disconnected';

type EventHandler<T = any> = (payload: T) => void;

interface RealtimeContextType {
  connectionState: RealtimeConnectionState;
  joinDeviceGroup: (deviceId: number) => Promise<void>;
  leaveDeviceGroup: (deviceId: number) => Promise<void>;
  subscribe: <T = any>(eventName: string, handler: EventHandler<T>) => () => void;
}

const HUB_EVENTS = [
  'MeasurementReceived',
  'DeviceCreated',
  'DeviceUpdated',
  'DeviceDeleted',
  'AlertCreated',
  'AlertAcknowledged',
] as const;

const RealtimeContext = createContext<RealtimeContextType>({
  connectionState: 'disconnected',
  joinDeviceGroup: async () => {},
  leaveDeviceGroup: async () => {},
  subscribe: () => () => {},
});

export const RealtimeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { token, isAuthenticated } = useAuth();
  const [connectionState, setConnectionState] = useState<RealtimeConnectionState>('disconnected');

  const connectionRef = useRef<HubConnection | null>(null);
  const listenersRef = useRef<Map<string, Set<EventHandler>>>(new Map());
  const joinedDevicesRef = useRef<Map<number, number>>(new Map());

  const rejoinActiveDeviceGroups = useCallback(async (connection: HubConnection) => {
    if (connection.state !== HubConnectionState.Connected) return;
    for (const deviceId of joinedDevicesRef.current.keys()) {
      try {
        await connection.invoke('JoinDeviceGroup', deviceId);
      } catch {
      }
    }
  }, []);

  useEffect(() => {
    if (!isAuthenticated || !token) {
      if (connectionRef.current) {
        connectionRef.current.stop().catch(() => {});
        connectionRef.current = null;
      }
      setConnectionState('disconnected');
      return;
    }

    let isDisposed = false;
    setConnectionState('connecting');

    const connection = new HubConnectionBuilder()
      .withUrl('/hubs/telemetry', {
        accessTokenFactory: () => token,
      })
      .withAutomaticReconnect([0, 2000, 5000, 10000, 30000])
      .configureLogging(LogLevel.Warning)
      .build();

    HUB_EVENTS.forEach((eventName) => {
      connection.on(eventName, (payload: any) => {
        const handlers = listenersRef.current.get(eventName);
        if (!handlers) return;
        handlers.forEach((handler) => {
          handler(payload);
        });
      });
    });

    connection.onreconnecting(() => {
      if (!isDisposed) setConnectionState('connecting');
    });

    connection.onreconnected(async () => {
      if (!isDisposed) {
        setConnectionState('connected');
        await rejoinActiveDeviceGroups(connection);
      }
    });

    connection.onclose(() => {
      if (!isDisposed) setConnectionState('disconnected');
    });

    connectionRef.current = connection;

    connection
      .start()
      .then(async () => {
        if (isDisposed) {
          await connection.stop().catch(() => {});
          return;
        }
        setConnectionState('connected');
        await rejoinActiveDeviceGroups(connection);
      })
      .catch(() => {
        if (!isDisposed) setConnectionState('disconnected');
      });

    return () => {
      isDisposed = true;
      connection.stop().catch(() => {});
      if (connectionRef.current === connection) {
        connectionRef.current = null;
      }
    };
  }, [isAuthenticated, token, rejoinActiveDeviceGroups]);

  const joinDeviceGroup = useCallback(async (deviceId: number) => {
    const currentCount = joinedDevicesRef.current.get(deviceId) || 0;
    joinedDevicesRef.current.set(deviceId, currentCount + 1);

    const connection = connectionRef.current;
    if (currentCount === 0 && connection && connection.state === HubConnectionState.Connected) {
      try {
        await connection.invoke('JoinDeviceGroup', deviceId);
      } catch {
      }
    }
  }, []);

  const leaveDeviceGroup = useCallback(async (deviceId: number) => {
    const currentCount = joinedDevicesRef.current.get(deviceId) || 0;
    if (currentCount <= 1) {
      joinedDevicesRef.current.delete(deviceId);
      const connection = connectionRef.current;
      if (connection && connection.state === HubConnectionState.Connected) {
        try {
          await connection.invoke('LeaveDeviceGroup', deviceId);
        } catch {
        }
      }
    } else {
      joinedDevicesRef.current.set(deviceId, currentCount - 1);
    }
  }, []);

  const subscribe = useCallback(<T,>(eventName: string, handler: EventHandler<T>) => {
    let handlers = listenersRef.current.get(eventName);
    if (!handlers) {
      handlers = new Set();
      listenersRef.current.set(eventName, handlers);
    }
    handlers.add(handler as EventHandler);

    return () => {
      const existing = listenersRef.current.get(eventName);
      if (!existing) return;
      existing.delete(handler as EventHandler);
      if (existing.size === 0) {
        listenersRef.current.delete(eventName);
      }
    };
  }, []);

  return (
    <RealtimeContext.Provider value={{ connectionState, joinDeviceGroup, leaveDeviceGroup, subscribe }}>
      {children}
    </RealtimeContext.Provider>
  );
};

export const useRealtime = () => useContext(RealtimeContext);

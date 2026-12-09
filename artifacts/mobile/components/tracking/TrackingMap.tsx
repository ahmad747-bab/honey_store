export type TrackingMapPoint = {
  latitude: number;
  longitude: number;
};

export type TrackingMapProps = {
  locale: 'ar' | 'en';
  agentLocation: (TrackingMapPoint & { accuracy: number | null; recordedAt: string; isStale: boolean }) | null;
  destination: TrackingMapPoint | null;
  statusBanner: string;
  isLiveConnected: boolean;
  trackingActive: boolean;
  isCancelled: boolean;
  isDelivered: boolean;
  hasAssignment: boolean;
};

export { TrackingMap } from './TrackingMap.web';

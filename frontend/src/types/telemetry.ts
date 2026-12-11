export interface PredictionResult {
  condition: 'Healthy' | 'Warning' | 'Critical';
  failure_risk_pct: number;
  confidence_pct: number;
  is_anomaly: boolean;
  anomaly_score: number;
  class_probabilities: {
    Healthy: number;
    Warning: number;
    Critical: number;
  };
}

export interface AlertItem {
  id: number;
  machine_id: string;
  severity: 'Warning' | 'Critical';
  category: string;
  message: string;
  recommendation: string;
  sensor_snapshot: {
    vibration: number;
    temperature: number;
    rpm: number;
    current: number;
    condition: string;
    failure_risk_pct: number;
  };
  acknowledged: boolean;
  created_at: string;
}

export interface TelemetryReading {
  id: number;
  machine_id: string;
  vibration: number;
  temperature: number;
  rpm: number;
  current: number;
  source: 'SIMULATION' | 'ESP32';
  condition: 'Healthy' | 'Warning' | 'Critical';
  failure_risk_pct: number;
  confidence_pct: number;
  is_anomaly: boolean;
  anomaly_score: number;
  class_probabilities: {
    Healthy: number;
    Warning: number;
    Critical: number;
  };
  created_at: string;
  prediction?: PredictionResult;
}

export interface SummaryStats {
  total_readings: number;
  avg_vibration: number;
  max_vibration: number;
  avg_temperature: number;
  max_temperature: number;
  avg_rpm: number;
  avg_current: number;
  max_current: number;
  avg_failure_risk: number;
  healthy_count: number;
  warning_count: number;
  critical_count: number;
  anomaly_count: number;
  active_alerts: number;
}

export interface SensorThresholds {
  vibration: {
    unit: string;
    min_valid: number;
    max_valid: number;
    warning_high: number;
    critical_high: number;
  };
  temperature: {
    unit: string;
    min_valid: number;
    max_valid: number;
    warning_high: number;
    critical_high: number;
  };
  rpm: {
    unit: string;
    min_valid: number;
    max_valid: number;
    nominal: number;
    warning_low: number;
    warning_high: number;
    critical_low: number;
    critical_high: number;
  };
  current: {
    unit: string;
    min_valid: number;
    max_valid: number;
    warning_low: number;
    warning_high: number;
    critical_high: number;
  };
}

export interface LiveDashboardData {
  mode: 'SIMULATION' | 'ESP32';
  simulation: {
    enabled: boolean;
    profile: 'healthy' | 'degrading' | 'critical' | 'intermittent';
    interval_seconds: number;
  };
  latest: TelemetryReading | null;
  series: TelemetryReading[];
  alerts: AlertItem[];
  stats: SummaryStats;
  thresholds: SensorThresholds;
}

export interface ModelMetrics {
  trained_at: string;
  dataset_rows: number;
  train_rows: number;
  test_rows: number;
  features: string[];
  note: string;
  random_forest: {
    accuracy: number;
    precision_weighted: number;
    recall_weighted: number;
    f1_weighted: number;
    confusion_matrix: number[][];
    labels: string[];
    classification_report: Record<string, {
      precision: number;
      recall: number;
      'f1-score': number;
      support: number;
    }>;
    feature_importances: Record<string, number>;
  };
  isolation_forest: {
    anomaly_accuracy: number;
    anomaly_precision: number;
    anomaly_recall: number;
    anomaly_f1: number;
  };
}

export interface VideoClip {
  id: string;
  filename: string;
  duration: number;
  width: number;
  height: number;
  fps?: number;
  size: number;
  creation_time?: string;
  url: string;
  rotation: number;
  start: number;
  end: number;
}

export interface RenderingJob {
  job_id: string;
  status: 'queued' | 'processing' | 'completed' | 'failed';
  progress: number;
  message: string;
  output_url?: string;
  error?: string;
}

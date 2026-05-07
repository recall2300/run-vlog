import * as FileSystem from 'expo-file-system';
import { Platform } from 'react-native';
import { VideoClip, RenderingJob } from '../types';

let FFmpegKit: any;
let ReturnCode: any;

try {
  const FFModule = require('ffmpeg-kit-react-native');
  FFmpegKit = FFModule.FFmpegKit;
  ReturnCode = FFModule.ReturnCode;
} catch (e) {
  console.warn("FFmpegKit not found. Running in UI-only mode (Expo Go compatible).");
}

export class FFmpegService {
  private static FPS = 60;

  static async buildCommand(clips: VideoClip[], overlapTime: number) {
    const sortedClips = [...clips].sort((a, b) => clips.indexOf(a) - clips.indexOf(b));
    
    const firstClip = sortedClips[0];
    const origH = firstClip.rotation % 180 === 90 ? firstClip.width : firstClip.height;
    const targetH = origH % 2 === 0 ? origH : origH - 1;
    let targetW = Math.floor(targetH * 9 / 16);
    if (targetW % 2 !== 0) targetW -= 1;
    
    const segmentH = Math.floor(targetH / 3);
    const finalSegmentH = segmentH % 2 === 0 ? segmentH : segmentH - 1;

    let currentStart = 0;
    const clipTimings = sortedClips.map(clip => {
      const duration = clip.end - clip.start;
      const start = currentStart;
      const end = start + duration;
      currentStart = Math.max(0, end - overlapTime);
      return { start, end, duration };
    });

    const totalDuration = clipTimings[clipTimings.length - 1].end;
    const is10Bit = true;
    const outPixFmt = is10Bit ? "yuv420p10le" : "yuv420p";
    const overlayFmt = is10Bit ? "yuv420p10" : "yuv420";

    const cPrim = "bt709";
    const cTrc = "bt709";
    const cSpace = "bt709";
    const cRange = "tv";

    let correctFilters = [
        `color=c=black:s=${targetW}x${targetH}:d=${totalDuration}:r=${this.FPS},` +
        `setparams=color_primaries=${cPrim}:color_trc=${cTrc}:colorspace=${cSpace}:range=${cRange},` +
        `format=${outPixFmt}[base]`
    ];
    
    const inputs: string[] = [];
    sortedClips.forEach((clip, i) => {
        inputs.push("-ss", clip.start.toString(), "-t", clipTimings[i].duration.toString(), "-i", clip.url);
        const rem = i % 4;
        let yPos = finalSegmentH;
        if (rem === 1) yPos = 0;
        else if (rem === 3) yPos = 2 * finalSegmentH;
        const rot = { 90: "transpose=1,", 180: "transpose=2,transpose=2,", 270: "transpose=2," }[clip.rotation] || "";
        
        correctFilters.push(`[${i}:v]${rot}scale=${targetW}:${finalSegmentH}:force_original_aspect_ratio=increase:out_color_matrix=${cSpace}:out_range=${cRange},crop=${targetW}:${finalSegmentH},setsar=1,fps=${this.FPS},setpts=PTS-STARTPTS+${clipTimings[i].start}/TB,format=${outPixFmt}[v${i}_sync]`);
        const prev = i === 0 ? "base" : `ov${i - 1}`;
        correctFilters.push(`[${prev}][v${i}_sync]overlay=0:${yPos}:format=${overlayFmt}:enable='between(t,${clipTimings[i].start},${clipTimings[i].end})'[ov${i}]`);
        const delay = Math.floor(clipTimings[i].start * 1000);
        correctFilters.push(`[${i}:a]aresample=async=1,adelay=${delay}|${delay}[a${i}_sync]`);
    });
    const aLabelsFixed = sortedClips.map((_, i) => `[a${i}_sync]`).join('');
    correctFilters.push(`${aLabelsFixed}amix=inputs=${sortedClips.length}:duration=longest[outa]`);

    const outputFilename = `master_${Date.now()}.mp4`;
    const outputPath = `${FileSystem.cacheDirectory}${outputFilename}`;
    const vEncoder = Platform.OS === 'ios' ? 'hevc_videotoolbox' : 'hevc_mediacodec';
    const threads = 4;

    const lastV = `ov${sortedClips.length - 1}`;
    const commandParams = [
      "-y",
      ...inputs,
      "-filter_complex", `"${correctFilters.join(';')}"`,
      "-map", `[${lastV}]`, "-map", "[outa]",
      "-c:v", vEncoder,
      "-b:v", "15M",
      "-pix_fmt", outPixFmt,
      "-color_range", cRange,
      "-color_primaries", cPrim,
      "-color_trc", cTrc,
      "-colorspace", cSpace,
      "-tag:v", "hvc1",
      "-c:a", "aac", "-b:a", "256k",
      "-r", this.FPS.toString(),
      "-threads", threads.toString(),
      "-movflags", "+faststart+write_colr",
      outputPath
    ];

    return {
        command: commandParams.join(' '),
        totalDuration,
        outputPath
    };
  }

  static async renderVideo(
    clips: VideoClip[],
    overlapTime: number,
    onProgress: (progress: number, message: string) => void
  ): Promise<string> {
    const { command, totalDuration, outputPath } = await this.buildCommand(clips, overlapTime);

    if (!FFmpegKit) {
      throw new Error("FFmpeg 엔진이 로드되지 않았습니다. 실제 렌더링을 위해서는 '개발 빌드'가 필요합니다. 현재는 UI만 테스트 가능합니다.");
    }

    return new Promise((resolve, reject) => {
      FFmpegKit.executeAsync(command, async (session) => {
        const returnCode = await session.getReturnCode();
        if (ReturnCode.isSuccess(returnCode)) {
          resolve(outputPath);
        } else {
          const failStackTrace = await session.getFailStackTrace();
          reject(new Error(`FFmpeg failed: ${failStackTrace}`));
        }
      }, (log) => {
        const logMessage = log.getMessage();
        const timeMatch = logMessage.match(/time=(\d+):(\d+):(\d+\.\d+)/);
        if (timeMatch) {
          const h = parseFloat(timeMatch[1]);
          const m = parseFloat(timeMatch[2]);
          const s = parseFloat(timeMatch[3]);
          const currTime = h * 3600 + m * 60 + s;
          const progress = Math.min(99, Math.floor((currTime / totalDuration) * 100));
          onProgress(progress, `마스터링 중... (${progress}%)`);
        }
      });
    });
  }
}

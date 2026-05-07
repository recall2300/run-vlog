// Mocking React Native and Expo globals for the test
(global as any).Platform = { OS: 'ios' };
(global as any).FileSystem = { cacheDirectory: '/tmp/' };

import { FFmpegService } from '../services/FFmpegService';
import { VideoClip } from '../types';

async function testCommandGeneration() {
  const mockClips: VideoClip[] = [
    {
      id: '1',
      filename: 'video1.mp4',
      duration: 10,
      width: 1080,
      height: 1920,
      size: 1000000,
      url: 'file:///path/to/video1.mp4',
      rotation: 0,
      start: 0,
      end: 5,
    },
    {
      id: '2',
      filename: 'video2.mp4',
      duration: 10,
      width: 1080,
      height: 1920,
      size: 1000000,
      url: 'file:///path/to/video2.mp4',
      rotation: 90,
      start: 2,
      end: 7,
    }
  ];

  console.log("--- Testing FFmpeg Command Generation ---");
  try {
    const { command, totalDuration, outputPath } = await FFmpegService.buildCommand(mockClips, 1.0);
    
    console.log("Total Duration:", totalDuration);
    console.log("Output Path:", outputPath);
    console.log("Generated Command:\n", command);
    
    // Check for critical 10-bit HDR options
    if (command.includes('setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv')) {
      console.log("✅ HDR setparams included");
    } else {
      console.log("❌ HDR setparams MISSING");
    }
    
    if (command.includes('out_color_matrix=bt709:out_range=tv')) {
      console.log("✅ Scale color matrix included");
    } else {
      console.log("❌ Scale color matrix MISSING");
    }

    if (command.includes('hevc_videotoolbox')) {
      console.log("✅ iOS Hardware acceleration included");
    }
  } catch (e) {
    console.error("Test failed:", e);
  }
}

testCommandGeneration();

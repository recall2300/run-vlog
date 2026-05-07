import React, { useState, useEffect, useCallback } from "react";
import { View, Text, TouchableOpacity, Dimensions } from "react-native";
import { VideoView, useVideoPlayer } from 'expo-video';
import {
  GripVertical, Trash2, RotateCw, Clock,
  Monitor, HardDrive, Volume2, VolumeX
} from "lucide-react-native";
import { VideoClip } from "../types";
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, runOnJS } from 'react-native-reanimated';

interface VideoCardProps {
  clip: VideoClip;
  isDarkMode: boolean;
  onUpdate: (id: string, start: number, end: number, rotation?: number) => void;
  onRemove: (id: string) => void;
  drag?: () => void;
  isActive?: boolean;
}

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const SLIDER_WIDTH = SCREEN_WIDTH - 80;

export default function VideoCard({ clip, isDarkMode, onUpdate, onRemove, drag, isActive }: VideoCardProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(true);

  const player = useVideoPlayer(clip.url, (p) => {
    p.loop = true;
    p.muted = true;
  });

  const handleRotate = () => {
    const nextRotation = (clip.rotation + 90) % 360;
    onUpdate(clip.id, clip.start, clip.end, nextRotation);
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = (seconds % 60).toFixed(1);
    return `${mins}:${secs.padStart(4, "0")}`;
  };

  const formatSize = (bytes: number) => {
    if (bytes === 0) return "0 B";
    const k = 1024;
    const sizes = ["B", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
  };

  const togglePlay = () => {
    if (isPlaying) {
      player.pause();
    } else {
      player.play();
    }
    setIsPlaying(!isPlaying);
  };

  const toggleMute = () => {
    player.muted = !isMuted;
    setIsMuted(!isMuted);
  };

  // Reanimated v4: 초기값을 0으로 두고 useEffect에서 동기화 (렌더 중 .value 접근 방지)
  const startX = useSharedValue(0);
  const endX = useSharedValue(SLIDER_WIDTH);

  useEffect(() => {
    const duration = clip.duration || 1;
    startX.value = (clip.start / duration) * SLIDER_WIDTH;
    endX.value = (clip.end / duration) * SLIDER_WIDTH;
  }, [clip.start, clip.end, clip.duration]);

  // clip 최신 값을 worklet에서 참조하기 위해 shared value로 전달
  const clipDuration = useSharedValue(clip.duration || 1);
  const clipId = clip.id; // 문자열은 worklet에서 직접 캡처 가능

  useEffect(() => {
    clipDuration.value = clip.duration || 1;
  }, [clip.duration]);

  const handleStartUpdate = useCallback(
    (newTime: number) => onUpdate(clipId, newTime, clip.end),
    [clipId, clip.end, onUpdate]
  );

  const handleEndUpdate = useCallback(
    (newTime: number) => onUpdate(clipId, clip.start, newTime),
    [clipId, clip.start, onUpdate]
  );

  const startGesture = Gesture.Pan()
    .onBegin(() => {
      'worklet';
    })
    .onUpdate((event) => {
      'worklet';
      const newX = Math.max(0, Math.min(endX.value - 10, startX.value + event.changeX));
      startX.value = newX;
      const newTime = (newX / SLIDER_WIDTH) * clipDuration.value;
      runOnJS(handleStartUpdate)(newTime);
    });

  const endGesture = Gesture.Pan()
    .onBegin(() => {
      'worklet';
    })
    .onUpdate((event) => {
      'worklet';
      const newX = Math.max(startX.value + 10, Math.min(SLIDER_WIDTH, endX.value + event.changeX));
      endX.value = newX;
      const newTime = (newX / SLIDER_WIDTH) * clipDuration.value;
      runOnJS(handleEndUpdate)(newTime);
    });

  const startHandleStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: startX.value - 10 }],
  }));

  const endHandleStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: endX.value - 10 }],
  }));

  const activeRangeStyle = useAnimatedStyle(() => ({
    left: startX.value,
    width: Math.max(0, endX.value - startX.value),
  }));

  return (
    <View className={`rounded-[28px] mb-4 overflow-hidden border ${isActive ? "opacity-70 border-indigo-500" : ""} ${isDarkMode ? "bg-white/[0.02] border-white/5" : "bg-white border-slate-200 shadow-sm"}`}>
      <View className="flex-row items-stretch h-40">
        {/* Drag Handle */}
        <TouchableOpacity onPressIn={drag} className={`w-10 flex items-center justify-center border-r ${isDarkMode ? "bg-white/[0.01] border-white/5" : "bg-slate-50 border-slate-100"}`}>
          <GripVertical size={16} color={isDarkMode ? "rgba(255,255,255,0.2)" : "#cbd5e1"} />
        </TouchableOpacity>

        {/* Video Preview */}
        <TouchableOpacity onPress={togglePlay} className="relative w-36 bg-black overflow-hidden flex items-center justify-center">
          <VideoView
            player={player}
            style={{ width: '100%', height: '100%', transform: [{ rotate: `${clip.rotation}deg` }] }}
            contentFit="contain"
            nativeControls={false}
          />
          {!isPlaying && (
            <View className="absolute inset-0 flex items-center justify-center bg-black/30">
              <View className="w-10 h-10 rounded-full bg-black/40 items-center justify-center">
                <View style={{ width: 0, height: 0, borderLeftWidth: 12, borderTopWidth: 8, borderBottomWidth: 8, borderLeftColor: 'white', borderTopColor: 'transparent', borderBottomColor: 'transparent', marginLeft: 4 }} />
              </View>
            </View>
          )}
          <TouchableOpacity onPress={toggleMute} className="absolute bottom-2 right-2 p-1.5 bg-black/40 rounded-full">
            {isMuted ? <VolumeX size={12} color="white" /> : <Volume2 size={12} color="white" />}
          </TouchableOpacity>
        </TouchableOpacity>

        {/* Content & Controls */}
        <View className="flex-1 p-4 justify-between">
          <View className="flex-row items-start justify-between">
            <View className="flex-1 mr-2">
              <Text numberOfLines={1} className={`text-sm font-black mb-2 ${isDarkMode ? "text-white/90" : "text-slate-800"}`}>
                {clip.filename}
              </Text>
              <View className="flex-row flex-wrap gap-1">
                <View className={`px-2 py-0.5 rounded-md flex-row items-center gap-1 ${isDarkMode ? "bg-white/5" : "bg-slate-100"}`}>
                  <Monitor size={10} color={isDarkMode ? "rgba(255,255,255,0.4)" : "#64748b"} />
                  <Text className={`text-[10px] font-bold ${isDarkMode ? "text-white/40" : "text-slate-500"}`}>{clip.width}x{clip.height}</Text>
                </View>
                <View className={`px-2 py-0.5 rounded-md flex-row items-center gap-1 ${isDarkMode ? "bg-indigo-500/10" : "bg-indigo-50"}`}>
                  <HardDrive size={10} color="#6366f1" />
                  <Text className={`text-[10px] font-bold ${isDarkMode ? "text-indigo-400" : "text-indigo-600"}`}>{formatSize(clip.size)}</Text>
                </View>
              </View>
            </View>
            <View className="flex-row gap-1">
              <TouchableOpacity onPress={handleRotate} className={`p-2 rounded-xl border ${isDarkMode ? "bg-white/5 border-white/5" : "bg-white border-slate-200"}`}>
                <RotateCw size={14} color={isDarkMode ? "rgba(255,255,255,0.3)" : "#94a3b8"} />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => onRemove(clip.id)} className={`p-2 rounded-xl border ${isDarkMode ? "bg-white/5 border-white/5" : "bg-white border-slate-200"}`}>
                <Trash2 size={14} color={isDarkMode ? "rgba(255,255,255,0.3)" : "#94a3b8"} />
              </TouchableOpacity>
            </View>
          </View>

          {/* Trim Slider */}
          <View className={`mt-3 p-3 rounded-2xl ${isDarkMode ? "bg-white/[0.01]" : "bg-slate-50"}`}>
            <View className="flex-row justify-between items-center mb-3">
              <View className="flex-row items-center gap-1">
                <Clock size={10} color="#6366f1" />
                <Text className="text-[10px] font-black text-indigo-500 uppercase">구간 설정</Text>
              </View>
              <Text className="text-[10px] font-black text-indigo-500">
                {formatTime(clip.start)} / {formatTime(clip.end)}
              </Text>
            </View>
            <View className="h-6 justify-center">
              <View className={`h-1 rounded-full ${isDarkMode ? "bg-white/5" : "bg-slate-200"}`}>
                <Animated.View className="absolute h-full bg-indigo-500/40 rounded-full" style={activeRangeStyle} />
              </View>
              <GestureDetector gesture={startGesture}>
                <Animated.View style={[startHandleStyle, { position: 'absolute' }]} className="w-5 h-5 bg-white border-2 border-indigo-500 rounded-lg shadow-lg items-center justify-center">
                  <View className="w-[1px] h-2 bg-indigo-500/30" />
                </Animated.View>
              </GestureDetector>
              <GestureDetector gesture={endGesture}>
                <Animated.View style={[endHandleStyle, { position: 'absolute' }]} className="w-5 h-5 bg-white border-2 border-indigo-500 rounded-lg shadow-lg items-center justify-center">
                  <View className="w-[1px] h-2 bg-indigo-500/30" />
                </Animated.View>
              </GestureDetector>
            </View>
          </View>
        </View>
      </View>
    </View>
  );
}

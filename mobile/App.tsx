import "./global.css";
import React, { useState, useCallback } from "react";
import { 
  View, Text, TouchableOpacity, ScrollView,
  StatusBar, Alert, ActivityIndicator, Dimensions 
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { 
  Upload, Play, Download, Video as VideoIcon, 
  Settings2, History, Sun, Moon 
} from "lucide-react-native";
import DraggableFlatList, { RenderItemParams, ScaleDecorator } from 'react-native-draggable-flatlist';
import * as ImagePicker from 'expo-image-picker';
import { VideoView, useVideoPlayer } from 'expo-video';
import * as FileSystem from 'expo-file-system';

import VideoCard from "./src/components/VideoCard";
import { FFmpegService } from "./src/services/FFmpegService";
import { VideoClip, RenderingJob } from "./src/types";

// expo-video: Preview player component for completed render output
function PreviewPlayer({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = true;
    p.play();
  });
  return (
    <VideoView
      player={player}
      style={{ width: '100%', height: '100%' }}
      contentFit="contain"
      nativeControls
    />
  );
}

export default function App() {
  const [clips, setClips] = useState<VideoClip[]>([]);
  const [isDarkMode, setIsDarkMode] = useState(true);
  const [job, setJob] = useState<RenderingJob | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [activeTab, setActiveTab] = useState<'timeline' | 'preview'>('timeline');
  const [overlapTime, setOverlapTime] = useState<number>(1.0);

  const toggleDarkMode = useCallback(() => setIsDarkMode(prev => !prev), []);

  const handlePickMedia = useCallback(async () => {
    try {
      // 미디어 라이브러리 접근 권한 요청
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('권한 필요', '미디어 라이브러리에 접근하려면 권한이 필요합니다.');
        return;
      }

      setIsUploading(true);
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaType.videos,
        allowsEditing: false,
        quality: 1,
        allowsMultipleSelection: true,
      });

      if (!result.canceled) {
        const newClips: VideoClip[] = result.assets.map(asset => ({
          id: Math.random().toString(36).substr(2, 9),
          filename: asset.fileName || `video_${Date.now()}.mp4`,
          duration: (asset.duration || 0) / 1000,
          width: asset.width,
          height: asset.height,
          size: asset.fileSize || 0,
          url: asset.uri,
          rotation: 0,
          start: 0,
          end: (asset.duration || 0) / 1000,
        }));
        setClips(prev => [...prev, ...newClips]);
      }
    } catch (error: any) {
      console.error('미디어 선택 오류:', error);
      Alert.alert('오류', '미디어를 불러오는 중 오류가 발생했습니다.');
    } finally {
      setIsUploading(false);
    }
  }, []);

  const handleUpdateClip = useCallback((id: string, start: number, end: number, rotation?: number) => {
    setClips(prev => prev.map(c => c.id === id ? { ...c, start, end, rotation: rotation ?? c.rotation } : c));
  }, []);

  const handleRemoveClip = useCallback((id: string) => {
    setClips(prev => prev.filter(c => c.id !== id));
  }, []);

  const startRendering = async () => {
    if (clips.length === 0) return;
    
    setJob({ job_id: 'local', status: 'processing', progress: 0, message: '마스터링 준비 중...' });
    
    try {
      const outputPath = await FFmpegService.renderVideo(clips, overlapTime, (progress, message) => {
        setJob(prev => prev ? { ...prev, progress, message } : null);
      });
      
      setJob({
        job_id: 'local',
        status: 'completed',
        progress: 100,
        message: '제작 완료!',
        output_url: outputPath
      });
      setActiveTab('preview');
    } catch (error: any) {
      console.error(error);
      setJob({
        job_id: 'local',
        status: 'failed',
        progress: 0,
        message: '제작 실패',
        error: error.message
      });
      Alert.alert("렌더링 실패", error.message);
    }
  };

  const renderItem = ({ item, drag, isActive }: RenderItemParams<VideoClip>) => {
    return (
      <ScaleDecorator>
        <VideoCard
          clip={item}
          isDarkMode={isDarkMode}
          onUpdate={handleUpdateClip}
          onRemove={handleRemoveClip}
          drag={drag}
          isActive={isActive}
        />
      </ScaleDecorator>
    );
  };

  return (
    <SafeAreaProvider>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <View className={`flex-1 transition-colors duration-500 ${isDarkMode ? "bg-[#0a0a0a]" : "bg-slate-50"}`}>
          <StatusBar barStyle={isDarkMode ? "light-content" : "dark-content"} />
          <SafeAreaView className="flex-1">
            
            {/* Header */}
            <View className={`px-6 py-4 flex-row justify-between items-center border-b ${isDarkMode ? "border-white/5 bg-black/40" : "border-slate-200 bg-white/80"}`}>
              <View className="flex-row items-center gap-3">
                <View className="w-10 h-10 bg-indigo-600 rounded-xl items-center justify-center shadow-lg">
                  <VideoIcon size={20} color="white" />
                </View>
                <View>
                  <Text className={`text-lg font-black tracking-tighter ${isDarkMode ? "text-white" : "text-slate-900"}`}>3단 VLOG</Text>
                  <Text className={`text-[10px] font-bold tracking-widest ${isDarkMode ? "text-white/40" : "text-slate-500"}`}>인스타 업로드용 3단편집기</Text>
                </View>
              </View>

              <View className="flex-row items-center gap-3">
                <TouchableOpacity onPress={toggleDarkMode} className={`w-9 h-9 rounded-full items-center justify-center ${isDarkMode ? "bg-white/5" : "bg-slate-200"}`}>
                  {isDarkMode ? <Sun size={18} color="rgba(255,255,255,0.5)" /> : <Moon size={18} color="#475569" />}
                </TouchableOpacity>
              </View>
            </View>

            {/* Tabs */}
            <View className="px-4 pt-4">
              <View className={`flex-row p-1 rounded-[16px] ${isDarkMode ? "bg-white/5" : "bg-slate-200"}`}>
                <TouchableOpacity
                  onPress={() => setActiveTab('timeline')}
                  className={`flex-1 py-2.5 items-center rounded-[12px] ${activeTab === 'timeline' ? (isDarkMode ? 'bg-white/10' : 'bg-white shadow-sm') : ''}`}
                >
                  <Text className={`text-sm font-black ${activeTab === 'timeline' ? (isDarkMode ? 'text-indigo-400' : 'text-indigo-700') : (isDarkMode ? 'text-white/40' : 'text-slate-800')}`}>
                    타임라인 ({clips.length})
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setActiveTab('preview')}
                  className={`flex-1 py-2.5 items-center rounded-[12px] ${activeTab === 'preview' ? (isDarkMode ? 'bg-white/10' : 'bg-white shadow-sm') : ''}`}
                >
                  <Text className={`text-sm font-black ${activeTab === 'preview' ? (isDarkMode ? 'text-indigo-400' : 'text-indigo-700') : (isDarkMode ? 'text-white/40' : 'text-slate-800')}`}>
                    미리보기 및 렌더링
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Main Content */}
            <View className="flex-1 p-4">
              {activeTab === 'timeline' ? (
                <View className="flex-1">
                  <View className="flex-row justify-between items-end mb-4 px-2">
                    <View>
                      <Text className={`text-2xl font-black ${isDarkMode ? "text-white" : "text-slate-900"}`}>타임라인</Text>
                      <Text className={`text-xs font-medium ${isDarkMode ? "text-white/40" : "text-slate-500"}`}>순서를 드래그하고 구간을 설정하세요.</Text>
                    </View>
                    <TouchableOpacity
                      onPress={handlePickMedia}
                      className="flex-row items-center gap-2 px-5 py-3 bg-indigo-600 rounded-[16px] shadow-lg"
                    >
                      {isUploading ? <ActivityIndicator size="small" color="white" /> : <Upload size={16} color="white" />}
                      <Text className="text-white font-bold text-sm">{isUploading ? "추가 중..." : "미디어 추가"}</Text>
                    </TouchableOpacity>
                  </View>

                  <DraggableFlatList
                    data={clips}
                    onDragEnd={({ data }) => setClips(data)}
                    keyExtractor={(item) => item.id}
                    renderItem={renderItem}
                    containerStyle={{ flex: 1 }}
                    showsVerticalScrollIndicator={false}
                    ListEmptyComponent={
                      <View className={`h-64 rounded-[32px] border-2 border-dashed items-center justify-center gap-4 ${isDarkMode ? "border-white/5 bg-white/[0.01]" : "border-slate-200 bg-slate-50"}`}>
                        <Text className={`text-sm font-bold text-center ${isDarkMode ? "text-white/30" : "text-slate-400"}`}>
                          버튼을 눌러 미디어를 추가하세요
                        </Text>
                      </View>
                    }
                  />
                </View>
              ) : (
                <View className={`flex-1 p-6 rounded-[32px] border ${isDarkMode ? "bg-white/[0.02] border-white/5" : "bg-white border-slate-200 shadow-xl"}`}>
                  <View className="flex-row items-center gap-3 mb-6">
                    <View className="w-10 h-10 bg-indigo-500/10 rounded-xl items-center justify-center">
                      <Settings2 size={20} color="#6366f1" />
                    </View>
                    <View>
                      <Text className={`text-xl font-black ${isDarkMode ? "text-white" : "text-slate-900"}`}>출력 미리보기</Text>
                      <Text className={`text-xs font-bold ${isDarkMode ? "text-white/40" : "text-slate-500"}`}>전체 {clips.length}개 클립 선택됨</Text>
                    </View>
                  </View>

                  <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
                    {job && job.status === "completed" && job.output_url ? (
                      <View className="items-center gap-4">
                        <View className={`w-full aspect-[9/16] max-h-[400px] rounded-[20px] overflow-hidden bg-black border ${isDarkMode ? "border-white/10" : "border-slate-200"}`}>
                          <PreviewPlayer uri={job.output_url} />
                        </View>
                        <TouchableOpacity
                          className="flex-row items-center justify-center gap-2 w-full py-4 bg-indigo-600 rounded-[16px] shadow-lg"
                        >
                          <Download size={18} color="white" />
                          <Text className="text-white font-bold">마스터 영상 저장하기</Text>
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => setJob(null)} className={`w-full py-3 rounded-[16px] items-center ${isDarkMode ? "bg-white/5" : "bg-slate-100"}`}>
                          <Text className={`text-sm font-bold ${isDarkMode ? "text-white/50" : "text-slate-600"}`}>새로운 영상 만들기</Text>
                        </TouchableOpacity>
                      </View>
                    ) : (
                      <View className="gap-6">
                        <View className={`p-4 rounded-[16px] border ${isDarkMode ? "bg-white/[0.01] border-white/5" : "bg-slate-50 border-slate-100"}`}>
                          <View className="flex-row justify-between mb-2">
                            <Text className={`text-[10px] font-black uppercase tracking-widest ${isDarkMode ? "text-white/40" : "text-slate-400"}`}>출력 규격</Text>
                            <View className="bg-indigo-500/10 px-2 py-0.5 rounded-md">
                              <Text className="text-[10px] font-black text-indigo-500">자동 최적화</Text>
                            </View>
                          </View>
                          <View className="flex-row items-center gap-2">
                            <History size={16} color="#6366f1" />
                            <Text className={`text-sm font-bold ${isDarkMode ? "text-white" : "text-slate-900"}`}>원본 10-bit 색감 및 해상도 유지</Text>
                          </View>
                        </View>

                        <View className={`p-4 rounded-[16px] border ${isDarkMode ? "bg-white/[0.01] border-white/5" : "bg-slate-50 border-slate-100"}`}>
                          <View className="flex-row justify-between mb-2">
                            <Text className={`text-[10px] font-black uppercase tracking-widest ${isDarkMode ? "text-white/40" : "text-slate-400"}`}>영상 오버랩 시간</Text>
                            <Text className="text-[10px] font-black text-indigo-500">{overlapTime.toFixed(1)}초</Text>
                          </View>
                          {/* Range slider replaced with simple plus/minus for mobile reliability */}
                          <View className="flex-row items-center justify-between">
                            <TouchableOpacity onPress={() => setOverlapTime(Math.max(0, overlapTime - 0.1))} className="w-10 h-10 items-center justify-center bg-indigo-500/10 rounded-full">
                               <Text className="text-indigo-500 font-bold">-</Text>
                            </TouchableOpacity>
                            <View className="flex-1 h-1 bg-indigo-500/20 mx-4 rounded-full">
                               <View className="h-full bg-indigo-500 rounded-full" style={{ width: `${(overlapTime / 3) * 100}%` }} />
                            </View>
                            <TouchableOpacity onPress={() => setOverlapTime(Math.min(3, overlapTime + 0.1))} className="w-10 h-10 items-center justify-center bg-indigo-500/10 rounded-full">
                               <Text className="text-indigo-500 font-bold">+</Text>
                            </TouchableOpacity>
                          </View>
                        </View>

                        {job ? (
                          <View className={`p-5 rounded-[16px] border ${isDarkMode ? "bg-white/[0.01] border-white/5" : "bg-indigo-50 border-indigo-100"}`}>
                            <View className="flex-row justify-between mb-3">
                              <Text className="text-sm font-black text-indigo-500">{job.message}</Text>
                              <Text className={`text-sm font-black ${isDarkMode ? "text-white" : "text-slate-900"}`}>{job.progress}%</Text>
                            </View>
                            <View className={`h-2 rounded-full overflow-hidden ${isDarkMode ? "bg-white/10" : "bg-indigo-200"}`}>
                              <View className="h-full bg-indigo-500" style={{ width: `${job.progress}%` }} />
                            </View>
                          </View>
                        ) : (
                          <TouchableOpacity
                            onPress={startRendering}
                            disabled={clips.length === 0}
                            className={`flex-row items-center justify-center gap-2 py-4 rounded-[16px] shadow-xl ${clips.length > 0 ? "bg-indigo-600" : (isDarkMode ? "bg-white/5" : "bg-slate-200")}`}
                          >
                            <Play size={18} color={clips.length > 0 ? "white" : (isDarkMode ? "rgba(255,255,255,0.2)" : "#94a3b8")} fill={clips.length > 0 ? "white" : "transparent"} />
                            <Text className={`text-base font-black ${clips.length > 0 ? "text-white" : (isDarkMode ? "text-white/20" : "#94a3b8")}`}>마스터 영상 제작하기</Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    )}
                  </ScrollView>
                </View>
              )}
            </View>

          </SafeAreaView>
        </View>
      </GestureHandlerRootView>
    </SafeAreaProvider>
  );
}

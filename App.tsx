import { useEffect, useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  Camera,
  useCameraDevice,
  useCameraPermission,
  useFrameProcessor,
} from 'react-native-vision-camera';
import { useTensorflowModel } from 'react-native-fast-tflite';
import { useResizePlugin } from 'vision-camera-resize-plugin';
import { useRunOnJS } from 'react-native-worklets-core';
import { NitroModules } from 'react-native-nitro-modules';

export default function App() {
  const { hasPermission, requestPermission } = useCameraPermission();
  const device = useCameraDevice('front');

  const objectModel = useTensorflowModel(require('./assets/mobilefacenet.tflite'), []);
  const model = objectModel.state === 'loaded' ? objectModel.model : undefined;

  const boxedModel = useMemo(
    () => (model != null ? NitroModules.box(model) : undefined),
    [model]
  );

  const { resize } = useResizePlugin();

  const logEmbedding = useRunOnJS((len: number, preview: number[]) => {
    console.log(`Embedding length: ${len}, first 5 values:`, preview);
  }, []);

  useEffect(() => {
    if (!hasPermission) requestPermission();
  }, [hasPermission]);

  const frameProcessor = useFrameProcessor((frame) => {
    'worklet';
    if (boxedModel == null) return;
    const tflite = boxedModel.unbox();

    const resized = resize(frame, {
      scale: { width: 112, height: 112 },
      pixelFormat: 'rgb',
      dataType: 'float32',
    });

    const inputBuffer = resized.buffer.slice(
      resized.byteOffset,
      resized.byteOffset + resized.byteLength
    ) as ArrayBuffer;
    const outputs = tflite.runSync([inputBuffer]);
    const embedding = new Float32Array(outputs[0]);

    logEmbedding(embedding.length, Array.from(embedding.slice(0, 5)));
  }, [boxedModel]);

  if (!hasPermission) return <View style={styles.center}><Text>Camera permission needed.</Text></View>;
  if (device == null) return <View style={styles.center}><Text>No front camera.</Text></View>;

  return (
    <View style={{ flex: 1 }}>
      <Camera
        style={StyleSheet.absoluteFill}
        device={device}
        isActive={true}
        frameProcessor={frameProcessor}
      />
      <View style={styles.banner}>
        <Text style={styles.bannerText}>
          {model ? 'Model loaded — check terminal for embeddings' : 'Loading model...'}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  banner: { position: 'absolute', bottom: 40, left: 0, right: 0, alignItems: 'center' },
  bannerText: { color: 'white', backgroundColor: 'rgba(0,0,0,0.6)', padding: 8, borderRadius: 6 },
});

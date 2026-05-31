import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  Camera,
  useCameraDevice,
  useCameraPermission,
} from 'react-native-vision-camera';

export default function App() {
  // 1. Permission: ask the user to allow the camera
  const { hasPermission, requestPermission } = useCameraPermission();

  // 2. Device: grab the FRONT camera (selfie cam — what we want for faces)
  const device = useCameraDevice('front');

  // 3. On screen load, request permission if we don't have it yet
  useEffect(() => {
    if (!hasPermission) requestPermission();
  }, [hasPermission]);

  // 4. Guard screens: show a message instead of crashing if not ready
  if (!hasPermission) {
    return (
      <View style={styles.center}>
        <Text style={styles.text}>Camera permission needed.</Text>
      </View>
    );
  }
  if (device == null) {
    return (
      <View style={styles.center}>
        <Text style={styles.text}>No front camera found.</Text>
      </View>
    );
  }

  // 5. Show the live feed, full screen
  return (
    <Camera
      style={StyleSheet.absoluteFill}
      device={device}
      isActive={true}
    />
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  text: { fontSize: 16 },
});

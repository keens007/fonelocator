import { Image } from 'expo-image';
import { Platform, StyleSheet, Alert, Linking, TouchableOpacity, ActivityIndicator, View } from 'react-native';
import { useEffect, useState } from 'react';
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import * as Device from 'expo-device';
import * as Application from 'expo-application';
import * as Battery from 'expo-battery';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { MaterialIcons } from '@expo/vector-icons';
import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';

const LOCATION_TASK = 'background-location-task';
const LOCATION_INTERVAL_KEY = 'LOCATION_INTERVAL_SECONDS'; // setting stored in AsyncStorage

TaskManager.defineTask(LOCATION_TASK, async ({ data, error }) => {
  if (error) return console.error("Task error:", error);
  if (data) {
    const { locations } = data;
    console.log("Background locations:", locations);
  }
});

export default function HomeScreen() {
  const [location, setLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const [placeName, setPlaceName] = useState<string>('Fetching place...');
  const [serviceStatus, setServiceStatus] = useState('Stopped');
  const [isStarting, setIsStarting] = useState(false);
  const [batteryLevel, setBatteryLevel] = useState<number | null>(null);
  const [intervalSec, setIntervalSec] = useState<number>(30); // default 30s if not set

  const currentDateTime = new Date().toLocaleString();

  // Get device info
  const deviceInfo = {
    name: Application.applicationName,
    model: Device.modelName,
    brand: Device.brand,
    os: Device.osName + ' ' + Device.osVersion,
    deviceType: Device.deviceType,
  };

  const deviceImage =
    Platform.OS === 'ios'
      ? 'https://img.icons8.com/ios-filled/100/iphone.png'
      : 'https://img.icons8.com/ios-filled/100/android.png';

  // Fetch saved interval from settings
  useEffect(() => {
    const loadInterval = async () => {
      try {
        const saved = await AsyncStorage.getItem(LOCATION_INTERVAL_KEY);
        if (saved) setIntervalSec(Number(saved));
      } catch (err) {
        console.warn("Failed to load interval:", err);
      }
    };
    loadInterval();
  }, []);

  // Battery monitoring
  useEffect(() => {
    const getBattery = async () => {
      const level = await Battery.getBatteryLevelAsync();
      setBatteryLevel(Math.round(level * 100));
    };
    getBattery();

    const subscription = Battery.addBatteryLevelListener(({ batteryLevel }) => {
      setBatteryLevel(Math.round(batteryLevel * 100));
    });
    return () => subscription.remove();
  }, []);

  async function reverseGeocode(coords: { latitude: number; longitude: number }) {
    try {
      const results = await Location.reverseGeocodeAsync(coords);
      if (results.length > 0) {
        const place = results[0];
        const fullAddress = [
          place.name,
          place.street,
          place.city,
          place.region,
          place.postalCode,
          place.country
        ].filter(Boolean).join(', ');
        setPlaceName(fullAddress || 'Unknown place');
      }
    } catch {
      setPlaceName('Unknown place');
    }
  }

  const startLocationService = async () => {
    if (isStarting) return;
    setIsStarting(true);

    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission denied', 'Foreground location permission is required.');
        setIsStarting(false);
        return;
      }

      await Location.startLocationUpdatesAsync(LOCATION_TASK, {
        accuracy: Location.Accuracy.High,
        timeInterval: intervalSec * 1000, // 🔥 dynamic interval from settings
        showsBackgroundLocationIndicator: true,
        foregroundService: {
          notificationTitle: 'Location Tracking',
          notificationBody: `Tracking every ${intervalSec} seconds`,
        },
      });

      setServiceStatus('Running');
      const current = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      const coords = { latitude: current.coords.latitude, longitude: current.coords.longitude };
      setLocation(coords);
      await reverseGeocode(coords);

    } catch (err: any) {
      Alert.alert('Error', 'Failed to start location tracking: ' + err.message);
      setServiceStatus('Stopped');
    } finally {
      setIsStarting(false);
    }
  };

  const openGoogleMaps = () => {
    if (!location) return;
    const { latitude, longitude } = location;
    const url = `https://www.google.com/maps?ll=${latitude},${longitude}&z=17&q=${latitude},${longitude}`;
    Linking.openURL(url);
  };

  const mapUrl = location
    ? `https://maps.googleapis.com/maps/api/staticmap?center=${location.latitude},${location.longitude}&zoom=16&size=600x400&maptype=roadmap&markers=color:red%7C${location.latitude},${location.longitude}&key=YOUR_API_KEY`
    : null;

  return (
    <ThemedView style={styles.container}>
      {/* Device Info */}
      <View style={styles.deviceHeader}>
        <Image source={{ uri: deviceImage }} style={styles.deviceIcon} />
        <View>
          <ThemedText type="subtitle">{deviceInfo.model}</ThemedText>
          <ThemedText>{deviceInfo.brand}</ThemedText>
          <ThemedText>{deviceInfo.os}</ThemedText>
          {batteryLevel !== null && <ThemedText>🔋 Battery: {batteryLevel}%</ThemedText>}
        </View>
      </View>

      {/* Map */}
      {location && mapUrl ? (
        <Image source={{ uri: mapUrl }} style={styles.mapImage} />
      ) : (
        <View style={styles.loaderWrapper}>
          <ActivityIndicator size="large" color="#6200EE" />
          <ThemedText>Waiting for location...</ThemedText>
        </View>
      )}

      {/* Status Card */}
      <View style={styles.statusCard}>
        <ThemedText type="subtitle">📍 {placeName}</ThemedText>
        <ThemedText>Status: {serviceStatus}</ThemedText>
        <ThemedText>⏰ {currentDateTime}</ThemedText>
        <ThemedText>⏱ Interval: {intervalSec}s</ThemedText>

        {Platform.OS === 'android' && (
          <TouchableOpacity
            style={[styles.button, serviceStatus === 'Running' && styles.buttonDisabled]}
            onPress={startLocationService}
            disabled={serviceStatus === 'Running' || isStarting}
          >
            {isStarting ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <ThemedText style={styles.buttonText}>Start Tracking</ThemedText>
            )}
          </TouchableOpacity>
        )}
      </View>

      {/* FAB */}
      {location && (
        <TouchableOpacity style={styles.fab} onPress={openGoogleMaps}>
          <MaterialIcons name="navigation" size={28} color="#fff" />
        </TouchableOpacity>
      )}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f9f9f9' },
  deviceHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 15,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  deviceIcon: { width: 50, height: 50, marginRight: 15 },
  mapImage: { flex: 1, resizeMode: 'cover' },
  loaderWrapper: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  statusCard: {
    position: 'absolute',
    bottom: 20,
    left: 15,
    right: 15,
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 16,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 6,
    elevation: 5,
  },
  button: {
    backgroundColor: '#6200EE',
    paddingVertical: 10,
    borderRadius: 10,
    marginTop: 10,
    alignItems: 'center',
  },
  buttonDisabled: { backgroundColor: '#9e9e9e' },
  buttonText: { color: '#fff', fontWeight: '600' },
  fab: {
    position: 'absolute',
    bottom: 90,
    right: 20,
    backgroundColor: '#6200EE',
    borderRadius: 50,
    width: 56,
    height: 56,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 5,
  },
});

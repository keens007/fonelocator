import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Picker } from '@react-native-picker/picker';
import * as Battery from 'expo-battery';
import * as Device from 'expo-device';
import * as Location from 'expo-location';
import React, { useEffect, useRef, useState } from 'react';
import { Alert, Image, StyleSheet, TouchableOpacity, View } from 'react-native';

export default function TabTwoScreen() {
  const [intervalSec, setIntervalSec] = useState(30);
  const locationInterval = useRef<NodeJS.Timer | null>(null);

  const [expandedSections, setExpandedSections] = useState({
    location: true,
    security: false,
    device: false,
    profile: false,
  });

  const [deviceInfo, setDeviceInfo] = useState({
    brand: '',
    model: '',
    osName: '',
    osVersion: '',
    batteryLevel: 0,
  });
  const batteryInterval = useRef<NodeJS.Timer | null>(null);

  useEffect(() => {
    (async () => {
      const stored = await AsyncStorage.getItem('LOCATION_INTERVAL_SECONDS');
      if (stored) setIntervalSec(Number(stored));
    })();
  }, []);

  const updateInterval = async (newValue: number) => {
    setIntervalSec(newValue);
    await AsyncStorage.setItem('LOCATION_INTERVAL_SECONDS', String(newValue));
  };

  useEffect(() => {
    let isMounted = true;

    const startLocationPolling = async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return;

      if (locationInterval.current) clearInterval(locationInterval.current);

      locationInterval.current = setInterval(async () => {
        if (!isMounted) return;
        const loc = await Location.getCurrentPositionAsync({});
        console.log('Silent location update:', loc.coords);
      }, intervalSec * 1000);
    };

    startLocationPolling();

    return () => {
      isMounted = false;
      if (locationInterval.current) clearInterval(locationInterval.current);
    };
  }, [intervalSec]);

  const toggleSection = (section: string) => {
    setExpandedSections(prev => {
      const updated = { ...prev, [section]: !prev[section] };

      if (section === 'device' && updated.device) startDeviceService();
      else if (section === 'device') stopDeviceService();

      return updated;
    });
  };

  // Device Info Functions
  const startDeviceService = async () => {
    const batteryLevel = await Battery.getBatteryLevelAsync();
    setDeviceInfo({
      brand: Device.brand || 'Unknown',
      model: Device.modelName || 'Unknown',
      osName: Device.osName || 'Unknown',
      osVersion: Device.osVersion || 'Unknown',
      batteryLevel: Math.round((batteryLevel || 0) * 100),
    });

    batteryInterval.current = setInterval(async () => {
      const battery = await Battery.getBatteryLevelAsync();
      setDeviceInfo(prev => ({ ...prev, batteryLevel: Math.round((battery || 0) * 100) }));
    }, 15000);
  };

  const stopDeviceService = () => {
    if (batteryInterval.current) {
      clearInterval(batteryInterval.current);
      batteryInterval.current = null;
    }
  };

  const revokeAccess = () => {
    Alert.alert(
      'Revoke Access',
      'Are you sure you want to quit this device?',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Quit', style: 'destructive', onPress: () => console.log('Device revoked') },
      ]
    );
  };

  const renderSection = (title: string, key: string, content: JSX.Element) => (
    <View style={styles.card} key={key}>
      <TouchableOpacity
        style={styles.sectionHeader}
        onPress={() => toggleSection(key)}
      >
        <ThemedText style={styles.heading}>{title}</ThemedText>
        <Ionicons
          name={expandedSections[key] ? 'chevron-up' : 'chevron-down'}
          size={20}
          color="#666"
        />
      </TouchableOpacity>
      {expandedSections[key] && content}
    </View>
  );

  return (
    <ThemedView style={styles.container}>

      {renderSection(
        'Location Settings',
        'location',
        <View style={styles.intervalRow}>
          <ThemedText style={styles.label}>Check location every:</ThemedText>
          <Picker
            selectedValue={intervalSec}
            style={styles.picker}
            onValueChange={(value) => updateInterval(value)}
          >
            <Picker.Item label="10 sec" value={10} />
            <Picker.Item label="30 sec" value={30} />
            <Picker.Item label="1 min" value={60} />
            <Picker.Item label="5 min" value={300} />
          </Picker>
        </View>
      )}

      {renderSection(
        'Security Settings',
        'security',
        <View style={{ paddingVertical: 10 }}>
          <ThemedText style={styles.label}>Enable 2FA, change password, etc.</ThemedText>
        </View>
      )}

      {renderSection(
        'Device Settings',
        'device',
        <View style={{ paddingVertical: 10 }}>
          <Image
            // source={require('@/assets/device-placeholder.png')} // Replace with actual image if available
            style={{ width: '100%', height: 150, marginBottom: 12 }}
            resizeMode="contain"
          />
          <ThemedText style={styles.label}>Brand: {deviceInfo.brand}</ThemedText>
          <ThemedText style={styles.label}>Model: {deviceInfo.model}</ThemedText>
          <ThemedText style={styles.label}>OS: {deviceInfo.osName} {deviceInfo.osVersion}</ThemedText>
          <ThemedText style={styles.label}>Battery: {deviceInfo.batteryLevel}%</ThemedText>

          <TouchableOpacity
            style={{ backgroundColor: '#ff4d4f', padding: 10, borderRadius: 8, marginTop: 12 }}
            onPress={revokeAccess}
          >
            <ThemedText style={{ color: '#fff', textAlign: 'center', fontWeight: 'bold' }}>
              Revoke Access / Quit App
            </ThemedText>
          </TouchableOpacity>
        </View>
      )}

      {renderSection(
        'Profile Settings',
        'profile',
        <View style={{ paddingVertical: 10 }}>
          <ThemedText style={styles.label}>Update name, email, avatar, etc.</ThemedText>
        </View>
      )}

    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, backgroundColor: '#f9f9f9', alignItems: 'stretch' },
  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  heading: { color: '#666', fontSize: 18 },
  intervalRow: { flexDirection: 'row', alignItems: 'center', marginTop: 10 },
  label: { color: '#000', marginRight: 8 },
  picker: { flex: 1, color: '#000', backgroundColor: '#fff' },
});

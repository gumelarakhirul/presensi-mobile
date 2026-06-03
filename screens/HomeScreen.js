import React, { useState, useEffect } from 'react';
import { AuthContext } from "../context/AuthContext";
import { useContext } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Button,
  ActivityIndicator
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { MaterialIcons } from '@expo/vector-icons';
import * as Location from 'expo-location';

export default function HomeScreen() {
  const navigation = useNavigation();
  const [permission, requestPermission] = useCameraPermissions();

  // State QR Code
  const [scannedData, setScannedData] = useState(null);
  const [isScanning, setIsScanning] = useState(true);
  const [isCheckedIn, setIsCheckedIn] = useState(false);
  const { userData } = useContext(AuthContext);

  // State Lokasi
  const [locationStatus, setLocationStatus] = useState('checking'); // 'checking', 'valid', 'invalid', 'error'
  const [distance, setDistance] = useState(0);

  // Koordinat Kampus & Batas Radius
  const KAMPUS_LAT = -6.346000;
  const KAMPUS_LON = 107.149000;
  const MAKSIMAL_JARAK_METER = 5440;

  // URL API Backend
  const BASE_URL = "http://10.1.14.35:8080/api/presensi";

  // Trigger Cek Lokasi Otomatis Saat Halaman Dibuka
  useEffect(() => {
    verifyLocation();
  }, []);

  // Fungsi Menghitung Jarak (Haversine Formula)
  const calculateDistance = (lat1, lon1, lat2, lon2) => {
    const R = 6371e3; // Radius bumi dalam meter
    const p1 = lat1 * Math.PI / 180;
    const p2 = lat2 * Math.PI / 180;
    const deltaP = (lat2 - lat1) * Math.PI / 180;
    const deltaLon = (lon2 - lon1) * Math.PI / 180;

    const a = Math.sin(deltaP / 2) * Math.sin(deltaP / 2) +
      Math.cos(p1) * Math.cos(p2) *
      Math.sin(deltaLon / 2) * Math.sin(deltaLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return R * c;
  };

  // Fungsi Verifikasi Lokasi Mahasiswa
  const verifyLocation = async () => {
    setLocationStatus('checking');
    try {
      let { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Akses Ditolak', 'Izin lokasi wajib diberikan untuk presensi.');
        setLocationStatus('error');
        return;
      }

      let currentLocation = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High
      });

      const jarakMeter = calculateDistance(
        currentLocation.coords.latitude,
        currentLocation.coords.longitude,
        KAMPUS_LAT,
        KAMPUS_LON
      );

      setDistance(Math.round(jarakMeter));

      // Validasi Jarak
      if (jarakMeter <= MAKSIMAL_JARAK_METER) {
        setLocationStatus('valid');
      } else {
        setLocationStatus('invalid');
      }
    } catch (error) {
      Alert.alert("Error Lokasi", "Gagal mengunci posisi satelit GPS Anda.");
      setLocationStatus('error');
    }
  };

  // Fungsi QR Scanner
  const handleBarCodeScanned = ({ type, data }) => {
    if (!isScanning) return;
    setIsScanning(false);
    try {
      const qrData = JSON.parse(data);
      setScannedData(qrData);
      Alert.alert(
        "QR Code Terdeteksi",
        `Mata Kuliah: ${qrData.kodeMk}\nPertemuan: ${qrData.pertemuanKe}\nRuangan: ${qrData.ruangan}\n\nLanjutkan Presensi?`,
        [
          {
            text: "Batal",
            onPress: () => {
              setIsScanning(true);
              setScannedData(null);
            },
            style: "cancel"
          },
          {
            text: "Ya, Check In",
            onPress: () => handleSubmitPresensi(qrData)
          }
        ]
      );
    } catch (error) {
      Alert.alert("QR Tidak Valid", "Pastikan Anda memindai QR Code Presensi Dosen.");
      setIsScanning(true);
    }
  };

  // Fungsi Submit Presensi ke API Backend
  const handleSubmitPresensi = async (qrData) => {
  const payload = {
    kodeMk: qrData.kodeMk,
    course: "Mobile Programming",
    date: new Date().toISOString().split("T")[0],
    jamPresensi: new Date().toISOString(),
    pertemuanKe: qrData.pertemuanKe,
    status: "Present",
    nimMhs: userData.nim_mhs,
    ruangan: qrData.ruangan,
    dosenPengampu: "Tim Dosen TRPL",
  };

    try {
      const response = await fetch(BASE_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify(payload)
      });
      const result = await response.json();

      if (response.ok) {
        setIsCheckedIn(true);
        Alert.alert("Berhasil!", "Presensi sukses dicatat ke Database.", [
          { text: "Lihat Riwayat", onPress: () => navigation.navigate("History") }
        ]);
      } else {
        Alert.alert("Gagal", result.message || "Terjadi kesalahan di server.");
      }
    } catch (error) {
      Alert.alert("Error Jaringan", "Pastikan IP Server benar dan Backend berjalan.");
    } finally {
      setIsScanning(true);
      setScannedData(null);
    }
  };

  // 1. Sedang Mencari Sinyal GPS
  if (locationStatus === 'checking') {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#0056b3" />
        <Text style={styles.loadingText}>Memverifikasi Lokasi Anda...</Text>
        <Text style={{ color: 'gray', marginTop: 10 }}>Pastikan Anda berada di area Kampus.</Text>
      </View>
    );
  }

  // 2. Lokasi di Luar Radius Kampus atau Error
  if (locationStatus === 'invalid' || locationStatus === 'error') {
    return (
      <View style={styles.centerContainer}>
        <MaterialIcons
          name={locationStatus === 'invalid' ? "block" : "error-outline"}
          size={80}
          color="#dc3545"
          style={{ marginBottom: 15 }}
        />
        <Text style={styles.errorTitle}>
          {locationStatus === 'invalid' ? "Akses Ditolak" : "Error Lokasi"}
        </Text>
        <Text style={styles.errorSubtitle}>
          {locationStatus === 'invalid'
            ? `Anda terdeteksi berada ${distance} meter dari titik kampus. Maksimal jarak yang diizinkan adalah ${MAKSIMAL_JARAK_METER} meter.`
            : "Gagal memverifikasi lokasi Anda. Pastikan GPS aktif dan izin lokasi diberikan."
          }
        </Text>
        <TouchableOpacity style={styles.buttonRequest} onPress={verifyLocation}>
          <Text style={styles.buttonText}>Cek Ulang Lokasi</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // 3. Izin Kamera belum diputuskan
  if (!permission) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#0056b3" />
      </View>
    );
  }

  // 4. Izin Kamera Ditolak
  if (!permission.granted) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.infoText}>Aplikasi butuh akses kamera untuk memindai QR!</Text>
        <TouchableOpacity style={styles.buttonRequest} onPress={requestPermission}>
          <Text style={styles.buttonText}>Aktifkan Kamera</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // 5. Lokasi Valid & Kamera Diizinkan, Tampilkan Scanner QR Code
  return (
    <View style={styles.container}>
      <CameraView
        style={StyleSheet.absoluteFillObject}
        facing="back"
        onBarcodeScanned={isScanning ? handleBarCodeScanned : undefined}
        barcodeScannerSettings={{
          barcodeTypes: ["qr"],
        }}
      />
      <View style={[styles.overlay, StyleSheet.absoluteFillObject]}>
        <View style={styles.unfocusedContainer}>
          {/* Indikator Hijau bahwa lokasi aman */}
          <View style={styles.validLocationBadge}>
            <MaterialIcons name="check-circle" size={18} color="white" style={{ marginRight: 5 }} />
            <Text style={styles.validLocationText}>Lokasi Valid ({distance}m)</Text>
          </View>
        </View>

        <View style={styles.focusedContainer}>
          <View style={styles.borderCornerTopLeft} />
          <View style={styles.borderCornerTopRight} />
          <View style={styles.borderCornerBottomLeft} />
          <View style={styles.borderCornerBottomRight} />
        </View>

        <View style={styles.unfocusedContainer}>
          <Text style={styles.scanText}>Arahkan Kamera ke QR Code Dosen</Text>
          {!isScanning && (
            <TouchableOpacity
              style={[styles.buttonRequest, { backgroundColor: '#ffc107', marginTop: 15 }]}
              onPress={() => setIsScanning(true)}
            >
              <Text style={[styles.buttonText, { color: '#212529' }]}>Scan Lagi</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </View>
  );
}

// Styling
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'black',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f4f6f9',
    padding: 20,
  },
  loadingText: {
    marginTop: 20,
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  infoText: {
    color: '#333',
    textAlign: 'center',
    margin: 30,
    fontSize: 16,
  },
  buttonRequest: {
    backgroundColor: '#0056b3',
    padding: 15,
    borderRadius: 10,
    alignSelf: 'center',
    marginTop: 20,
    width: '80%',
    alignItems: 'center',
  },
  buttonText: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 16,
  },
  emojiError: {
    fontSize: 60,
    marginBottom: 10,
  },
  errorTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#dc3545',
    marginBottom: 10,
  },
  errorSubtitle: {
    fontSize: 16,
    textAlign: 'center',
    color: '#666',
    lineHeight: 24,
  },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  unfocusedContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  focusedContainer: {
    width: 250,
    height: 250,
    alignSelf: 'center',
    backgroundColor: 'transparent',
    position: 'relative',
  },
  scanText: {
    color: 'white',
    fontSize: 16,
    marginTop: 20,
    fontWeight: 'bold',
    backgroundColor: 'rgba(0,0,0,0.7)',
    padding: 10,
    borderRadius: 5,
  },
  validLocationBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(40, 167, 69, 0.9)',
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 20,
    marginBottom: 20,
  },
  validLocationText: {
    color: 'white',
    fontWeight: 'bold',
  },
  borderCornerTopLeft: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: 40,
    height: 40,
    borderTopWidth: 5,
    borderLeftWidth: 5,
    borderColor: '#007bff',
  },
  borderCornerTopRight: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 40,
    height: 40,
    borderTopWidth: 5,
    borderRightWidth: 5,
    borderColor: '#007bff',
  },
  borderCornerBottomLeft: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    width: 40,
    height: 40,
    borderBottomWidth: 5,
    borderLeftWidth: 5,
    borderColor: '#007bff',
  },
  borderCornerBottomRight: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 40,
    height: 40,
    borderBottomWidth: 5,
    borderRightWidth: 5,
    borderColor: '#007bff',
  },
});
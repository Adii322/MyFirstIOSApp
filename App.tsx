
import React, { useState } from 'react';

import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  StatusBar,
} from 'react-native';

export default function App() {
  const [angka, setAngka] = useState(0);

  const tambah = () => {
    setAngka(angka + 1);
  };

  const kurang = () => {
    setAngka(Math.max(0, angka - 1));
  };

  const reset = () => {
    setAngka(0);
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />

      <View style={styles.content}>

        <Text style={styles.logo}>MY FIRST APP</Text>

        <Text style={styles.title}>
          Selamat Datang!
        </Text>

        <Text style={styles.subtitle}>
          Aplikasi iPhone pertama saya
        </Text>

        <View style={styles.card}>

          <Text style={styles.label}>
            NILAI COUNTER
          </Text>

          <Text style={styles.number}>
            {angka}
          </Text>

          <Text style={styles.description}>
            Tekan tombol untuk mengubah angka
          </Text>

          <View style={styles.buttonRow}>

            <TouchableOpacity
              style={styles.button}
              onPress={kurang}
            >
              <Text style={styles.buttonText}>−</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.button}
              onPress={tambah}
            >
              <Text style={styles.buttonText}>+</Text>
            </TouchableOpacity>

          </View>

          <TouchableOpacity
            style={styles.resetButton}
            onPress={reset}
          >
            <Text style={styles.resetText}>
              RESET ANGKA
            </Text>
          </TouchableOpacity>

        </View>

        <Text style={styles.footer}>
          Dibuat menggunakan React Native + Expo
        </Text>

      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({

  container: {
    flex: 1,
    backgroundColor: '#F4F7FC',
  },

  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },

  logo: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#3478F6',
    letterSpacing: 3,
    marginBottom: 15,
  },

  title: {
    fontSize: 29,
    fontWeight: 'bold',
    color: '#17233C',
  },

  subtitle: {
    fontSize: 14,
    color: '#7B8497',
    marginTop: 8,
    marginBottom: 35,
  },

  card: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    padding: 25,
    borderRadius: 24,
    alignItems: 'center',
    elevation: 5,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 15,
    shadowOffset: {
      width: 0,
      height: 5,
    },
  },

  label: {
    fontSize: 12,
    color: '#8B95A7',
    fontWeight: 'bold',
    letterSpacing: 2,
  },

  number: {
    fontSize: 80,
    fontWeight: 'bold',
    color: '#3478F6',
    marginVertical: 15,
  },

  description: {
    fontSize: 13,
    color: '#8992A2',
    marginBottom: 25,
  },

  buttonRow: {
    flexDirection: 'row',
    gap: 20,
  },

  button: {
    width: 65,
    height: 60,
    borderRadius: 17,
    backgroundColor: '#3478F6',
    justifyContent: 'center',
    alignItems: 'center',
  },

  buttonText: {
    color: '#FFFFFF',
    fontSize: 30,
    fontWeight: 'bold',
  },

  resetButton: {
    marginTop: 25,
    padding: 15,
  },

  resetText: {
    color: '#E05252',
    fontSize: 13,
    fontWeight: 'bold',
    letterSpacing: 1,
  },

  footer: {
    marginTop: 30,
    fontSize: 11,
    color: '#A0A8B6',
    textAlign: 'center',
  },

});

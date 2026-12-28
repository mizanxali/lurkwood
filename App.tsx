import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

export default function App() {
  return (
    <View style={styles.root}>
      <Text style={styles.title}>Lurkwood</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#14251c', alignItems: 'center', justifyContent: 'center' },
  title: { color: '#f4e6c1', fontSize: 40, fontWeight: '800' },
});

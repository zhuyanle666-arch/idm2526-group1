import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

export default function ItemDetailScreen() {
  return (
    <View style={styles.container}>
      <Text>Item Detail Screen</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center' },
});

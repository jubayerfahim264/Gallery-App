/**
 * Sample React Native App
 * https://github.com/facebook/react-native
 *
 * @format
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Modal,
  PermissionsAndroid,
  Permission,
  PermissionStatus,
  Pressable,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Text,
  useColorScheme,
  View,
} from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { CameraRoll, PhotoIdentifier } from '@react-native-camera-roll/camera-roll';
import mobileAds, {
  BannerAd,
  BannerAdSize,
  InterstitialAd,
  RewardedAd,
  AdEventType,
  RewardedAdEventType,
  TestIds,
} from 'react-native-google-mobile-ads';
import Video from 'react-native-video';

const SPLASH_ICON = require('./assets/icon.png');

function SplashScreen({ onFinish }: { onFinish: () => void }) {
  useEffect(() => {
    const t = setTimeout(onFinish, 2800);
    return () => clearTimeout(t);
  }, [onFinish]);

  return (
    <View style={splashStyles.container}>
      <StatusBar barStyle="light-content" />
      <View style={splashStyles.logoContainer}>
        <Image
          source={SPLASH_ICON}
          style={splashStyles.icon}
          resizeMode="contain"
        />
      </View>
      <Text style={splashStyles.title}>My Gallery</Text>
      <Text style={splashStyles.credit}>made by Jubayer Fahim</Text>
    </View>
  );
}

const splashStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#05060B',
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoContainer: {
    marginBottom: 24,
  },
  icon: {
    width: 96,
    height: 96,
  },
  title: {
    fontSize: 26,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 8,
  },
  credit: {
    fontSize: 14,
    color: '#9CA3AF',
    fontWeight: '500',
  },
});

function App() {
  const isDarkMode = useColorScheme() === 'dark';
  const [showSplash, setShowSplash] = useState(true);

  return (
    <SafeAreaProvider>
      <StatusBar barStyle={isDarkMode ? 'light-content' : 'dark-content'} />
      {showSplash ? (
        <SplashScreen onFinish={() => setShowSplash(false)} />
      ) : (
        <AppContent />
      )}
    </SafeAreaProvider>
  );
}

type AssetFilter = 'all' | 'photos' | 'videos';

const INTERSTITIAL_AD_UNIT_ID = __DEV__
  ? TestIds.INTERSTITIAL
  : 'ca-app-pub-3781453093578120/5668830856';

const REWARDED_AD_UNIT_ID = __DEV__
  ? TestIds.REWARDED
  : 'ca-app-pub-3781453093578120/6905890901';

const BANNER_AD_UNIT_ID = __DEV__
  ? TestIds.BANNER
  : 'ca-app-pub-3781453093578120/5843272434';

const interstitial = InterstitialAd.createForAdRequest(INTERSTITIAL_AD_UNIT_ID);
const rewarded = RewardedAd.createForAdRequest(REWARDED_AD_UNIT_ID);

function AppContent() {
  const [assets, setAssets] = useState<PhotoIdentifier[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<AssetFilter>('all');
  const [selectedAsset, setSelectedAsset] = useState<PhotoIdentifier | null>(
    null,
  );
  const [showRewardedInfo, setShowRewardedInfo] = useState<boolean>(false);
  const [rewardEarned, setRewardEarned] = useState<boolean>(false);

  useEffect(() => {
    mobileAds().initialize();
  }, []);

  useEffect(() => {
    const requestPermissionsAndLoad = async () => {
      try {
        setIsLoading(true);
        setError(null);

        const sdkInt = Number.parseInt(
          // @ts-ignore - PlatformConstants is not typed in RN core
          require('react-native').NativeModules.PlatformConstants.SDK_INT ?? '0',
          10,
        );

        const permissions: Permission[] = [];

        if (sdkInt >= 33) {
          permissions.push(
            PermissionsAndroid.PERMISSIONS.READ_MEDIA_IMAGES,
            PermissionsAndroid.PERMISSIONS.READ_MEDIA_VIDEO,
          );
        } else {
          permissions.push(
            PermissionsAndroid.PERMISSIONS.READ_EXTERNAL_STORAGE,
          );
        }

        const granted = await PermissionsAndroid.requestMultiple(permissions);

        const allGranted = permissions.every((perm: Permission) => {
          const status = granted[perm] as PermissionStatus | undefined;
          return status === PermissionsAndroid.RESULTS.GRANTED;
        });

        if (!allGranted) {
          setError('Storage permission is required to show your gallery.');
          setIsLoading(false);
          return;
        }

        const result = await CameraRoll.getPhotos({
          first: 400,
          assetType: 'All',
          include: ['fileSize', 'playableDuration', 'imageSize'],
        });

        setAssets(result.edges);
      } catch (e: any) {
        setError(e?.message ?? 'Failed to load gallery.');
      } finally {
        setIsLoading(false);
      }
    };

    requestPermissionsAndLoad();
  }, []);

  useEffect(() => {
    const interstitialListener = interstitial.addAdEventListener(
      AdEventType.CLOSED,
      () => {
        interstitial.load();
      },
    );

    const rewardedLoadedListener = rewarded.addAdEventListener(
      RewardedAdEventType.EARNED_REWARD,
      () => {
        setRewardEarned(true);
        setShowRewardedInfo(false);
        rewarded.load();
      },
    );

    interstitial.load();
    rewarded.load();

    return () => {
      interstitialListener();
      rewardedLoadedListener();
    };
  }, []);

  const filteredAssets = useMemo(() => {
    if (filter === 'all') {
      return assets;
    }
    if (filter === 'photos') {
      return assets.filter(a => a.node.type.startsWith('image'));
    }
    return assets.filter(a => a.node.type.startsWith('video'));
  }, [assets, filter]);

  const onPressAsset = useCallback((asset: PhotoIdentifier) => {
    if (interstitial.loaded) {
      interstitial.show();
    }
    setSelectedAsset(asset);
  }, []);

  const onCloseViewer = useCallback(() => {
    setSelectedAsset(null);
  }, []);

  const onShowRewarded = useCallback(() => {
    setShowRewardedInfo(true);
    if (rewarded.loaded) {
      rewarded.show();
    }
  }, []);

  const renderFilterButton = (
    key: AssetFilter,
    label: string,
  ): React.JSX.Element => {
    const isActive = filter === key;
    return (
      <Pressable
        key={key}
        style={[styles.filterButton, isActive && styles.filterButtonActive]}
        onPress={() => setFilter(key)}>
        <Text
          style={[styles.filterText, isActive && styles.filterTextActive]}
          numberOfLines={1}>
          {label}
        </Text>
      </Pressable>
    );
  };

  const renderItem = ({
    item,
    index,
  }: {
    item: PhotoIdentifier;
    index: number;
  }) => {
    const isVideo = item.node.type.startsWith('video');
    const uri = item.node.image.uri;

    return (
      <Pressable
        style={styles.thumbnailWrapper}
        onPress={() => onPressAsset(item)}>
        <Image source={{ uri }} style={styles.thumbnail} resizeMode="cover" />
        {isVideo && (
          <View style={styles.videoBadge}>
            <Text style={styles.videoBadgeText}>▶</Text>
          </View>
        )}
      </Pressable>
    );
  };

  const selectedIsVideo = selectedAsset?.node.type.startsWith('video');
  const selectedUri = selectedAsset?.node.image.uri;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>My Gallery</Text>
        <Pressable style={styles.rewardButton} onPress={onShowRewarded}>
          <Text style={styles.rewardButtonText}>
            {rewardEarned ? 'Thank you for supporting!' : 'Watch ad to support'}
          </Text>
        </Pressable>
      </View>

      <View style={styles.filtersRow}>
        {renderFilterButton('all', 'All')}
        {renderFilterButton('photos', 'Photos')}
        {renderFilterButton('videos', 'Videos')}
      </View>

      {isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" />
          <Text style={styles.messageText}>Loading your gallery…</Text>
        </View>
      ) : error ? (
        <View style={styles.centered}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : filteredAssets.length === 0 ? (
        <View style={styles.centered}>
          <Text style={styles.messageText}>No media found on this device.</Text>
        </View>
      ) : (
        <FlatList
          data={filteredAssets}
          keyExtractor={item => item.node.image.uri}
          numColumns={3}
          renderItem={renderItem}
          contentContainerStyle={styles.galleryContent}
        />
      )}

      <View style={styles.bannerContainer}>
        <BannerAd
          unitId={BANNER_AD_UNIT_ID}
          size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER}
        />
      </View>

      <Modal
        visible={!!selectedAsset}
        animationType="slide"
        onRequestClose={onCloseViewer}>
        <View style={styles.viewerContainer}>
          <Pressable style={styles.viewerCloseButton} onPress={onCloseViewer}>
            <Text style={styles.viewerCloseText}>Close</Text>
          </Pressable>
          {selectedUri ? (
            selectedIsVideo ? (
              <Video
                source={{ uri: selectedUri }}
                style={styles.viewerVideo}
                controls
                resizeMode="contain"
              />
            ) : (
              <Image
                source={{ uri: selectedUri }}
                style={styles.viewerImage}
                resizeMode="contain"
              />
            )
          ) : null}
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#05060B',
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  rewardButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#6366F1',
    backgroundColor: 'rgba(79,70,229,0.18)',
  },
  rewardButtonText: {
    color: '#E5E7EB',
    fontSize: 12,
    fontWeight: '500',
  },
  filtersRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingHorizontal: 12,
    paddingBottom: 8,
  },
  filterButton: {
    flex: 1,
    marginHorizontal: 4,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(148,163,184,0.5)',
    backgroundColor: 'rgba(15,23,42,0.9)',
    alignItems: 'center',
  },
  filterButtonActive: {
    borderColor: '#6366F1',
    backgroundColor: 'rgba(79,70,229,0.32)',
  },
  filterText: {
    color: '#9CA3AF',
    fontSize: 13,
    fontWeight: '500',
  },
  filterTextActive: {
    color: '#FFFFFF',
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  messageText: {
    marginTop: 8,
    color: '#E5E7EB',
  },
  errorText: {
    marginTop: 8,
    color: '#F97373',
  },
  galleryContent: {
    paddingHorizontal: 2,
    paddingBottom: 8,
  },
  thumbnailWrapper: {
    flex: 1 / 3,
    aspectRatio: 1,
    padding: 2,
  },
  thumbnail: {
    flex: 1,
    borderRadius: 10,
    backgroundColor: '#111827',
  },
  videoBadge: {
    position: 'absolute',
    right: 8,
    bottom: 8,
    backgroundColor: 'rgba(0,0,0,0.65)',
    borderRadius: 999,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  videoBadgeText: {
    color: '#F9FAFB',
    fontSize: 10,
  },
  bannerContainer: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(15,23,42,0.9)',
    backgroundColor: '#020617',
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 4,
  },
  viewerContainer: {
    flex: 1,
    backgroundColor: 'black',
  },
  viewerCloseButton: {
    position: 'absolute',
    top: 40,
    right: 16,
    zIndex: 2,
    backgroundColor: 'rgba(15,23,42,0.88)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  viewerCloseText: {
    color: '#F9FAFB',
    fontWeight: '600',
  },
  viewerImage: {
    flex: 1,
    width: '100%',
  },
  viewerVideo: {
    flex: 1,
    width: '100%',
  },
});

export default App;

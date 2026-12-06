package utils

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"log"
	"time"

	"github.com/redis/go-redis/v9"
)

// GetOrRefreshJSONCache reads a JSON-encoded value from Redis, falling back to RefreshJSONCache on cache miss.
func GetOrRefreshJSONCache[T any](
	ctx context.Context,
	rdb *redis.Client,
	dataKey, hashKey string,
	ttl time.Duration,
	fetchFn func() (T, error),
) (T, error) {
	var zero T
	if rdb != nil {
		cached, err := rdb.Get(ctx, dataKey).Bytes()
		if err == nil {
			var decoded T
			if unmarshalErr := json.Unmarshal(cached, &decoded); unmarshalErr == nil {
				return decoded, nil
			}
		} else if !errors.Is(err, redis.Nil) {
			log.Printf("warning: failed to read %s from redis: %v", dataKey, err)
		}
	}

	val, _, err := RefreshJSONCache(ctx, rdb, dataKey, hashKey, ttl, fetchFn)
	if err != nil {
		return zero, err
	}
	return val, nil
}

// RefreshJSONCache fetches fresh data via fetchFn and writes to Redis only if the SHA-256 hash changed.
func RefreshJSONCache[T any](
	ctx context.Context,
	rdb *redis.Client,
	dataKey, hashKey string,
	ttl time.Duration,
	fetchFn func() (T, error),
) (T, bool, error) {
	var zero T
	val, err := fetchFn()
	if err != nil {
		return zero, false, err
	}

	if rdb == nil {
		return val, false, nil
	}

	payload, err := json.Marshal(val)
	if err != nil {
		return zero, false, err
	}

	sum := sha256.Sum256(payload)
	newHash := hex.EncodeToString(sum[:])

	oldHash, err := rdb.Get(ctx, hashKey).Result()
	if err == nil && oldHash == newHash {
		exists, existsErr := rdb.Exists(ctx, dataKey).Result()
		if existsErr == nil && exists == 1 {
			_ = rdb.Expire(ctx, dataKey, ttl).Err()
			_ = rdb.Expire(ctx, hashKey, ttl).Err()
			return val, false, nil
		}
	}

	pipe := rdb.TxPipeline()
	pipe.Set(ctx, dataKey, payload, ttl)
	pipe.Set(ctx, hashKey, newHash, ttl)
	if _, err := pipe.Exec(ctx); err != nil {
		return val, false, err
	}

	return val, true, nil
}


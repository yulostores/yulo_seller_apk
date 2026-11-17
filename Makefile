# Yulo Partner (seller) app — Android builds.
#
#   make setup      one time: Java 17 + Android SDK licences/tools (Homebrew, no sudo)
#   make apk        release APK against the PRODUCTION backend → dist/yulo-partner-<version>.apk
#   make install    install that APK on the phone connected over USB
#   make keystore   one time: create the release signing key (keep it safe — see below)
#   make clean      remove the generated android/ project and dist/
#
# The API is fixed at build time (EXPO_PUBLIC_API_BASE is inlined into the bundle). The default
# is production — the same backend as the customer and delivery apps. Override for a test build:
#   make apk API_BASE=http://192.168.1.20:3100
#
# Signing: with keys/release.keystore present (make keystore) the APK is signed with it — keep
# that file and its password backed up; every future update must be signed with the same key.
# Without it, Gradle signs with the debug key: fine for installing on your own phones, not for
# the Play Store.

API_BASE        ?= https://yulo-backend-f4juo.ondigitalocean.app
VERSION         := $(shell node -p "require('./app.json').expo.version")
APK_OUT         := dist/yulo-partner-$(VERSION).apk

BREW_PREFIX     := $(shell brew --prefix 2>/dev/null || echo /opt/homebrew)
JAVA_HOME       ?= $(BREW_PREFIX)/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home
ANDROID_HOME    ?= $(BREW_PREFIX)/share/android-commandlinetools
SDKMANAGER      := $(ANDROID_HOME)/cmdline-tools/latest/bin/sdkmanager

KEYSTORE        := keys/release.keystore
KEY_ALIAS       ?= yulo-partner

export JAVA_HOME
export ANDROID_HOME
export ANDROID_SDK_ROOT := $(ANDROID_HOME)
export PATH := $(JAVA_HOME)/bin:$(ANDROID_HOME)/platform-tools:$(PATH)

.PHONY: help setup check prebuild apk install keystore clean

help:
	@sed -n '3,7p' Makefile | sed 's/^# //'

setup:
	brew list openjdk@17 >/dev/null 2>&1 || brew install openjdk@17
	brew list --cask android-commandlinetools >/dev/null 2>&1 || brew install --cask android-commandlinetools
	yes | "$(SDKMANAGER)" --licenses >/dev/null
	"$(SDKMANAGER)" "platform-tools"
	npm install
	@echo "Setup done. Gradle downloads the exact SDK platform, build-tools and NDK on the first build."

check:
	@test -x "$(JAVA_HOME)/bin/java" || (echo "Java 17 missing — run: make setup" && exit 1)
	@test -x "$(SDKMANAGER)" || (echo "Android SDK missing — run: make setup" && exit 1)
	@test -d node_modules || (echo "Run: npm install" && exit 1)
	@echo "Java: $$("$(JAVA_HOME)/bin/java" -version 2>&1 | head -1)"
	@echo "SDK:  $(ANDROID_HOME)"
	@echo "API:  $(API_BASE)"

# The native android/ project is generated from app.json each time (never edited by hand).
prebuild: check
	EXPO_NO_TYPESCRIPT_SETUP=1 EXPO_PUBLIC_API_BASE=$(API_BASE) npx expo prebuild --platform android --clean --no-install
	echo "sdk.dir=$(ANDROID_HOME)" > android/local.properties

apk: prebuild
	cd android && EXPO_PUBLIC_API_BASE=$(API_BASE) NODE_ENV=production ./gradlew assembleRelease --no-daemon \
		$(if $(wildcard $(KEYSTORE)),-PyuloKeystore=$(abspath $(KEYSTORE)) -PyuloKeyAlias=$(KEY_ALIAS) -PyuloStorePassword="$$YULO_KEYSTORE_PASSWORD" -PyuloKeyPassword="$$YULO_KEYSTORE_PASSWORD",)
	mkdir -p dist
	cp android/app/build/outputs/apk/release/app-release.apk $(APK_OUT)
	@echo ""
	@echo "Built $(APK_OUT) ($$(du -h $(APK_OUT) | cut -f1)) — API: $(API_BASE)"
	@"$(ANDROID_HOME)/build-tools/"*/apksigner verify --print-certs $(APK_OUT) 2>/dev/null | grep -m1 "certificate DN" || true

install:
	@test -f $(APK_OUT) || (echo "No APK yet — run: make apk" && exit 1)
	adb install -r $(APK_OUT)

keystore:
	@test ! -f $(KEYSTORE) || (echo "$(KEYSTORE) already exists — not overwriting it." && exit 1)
	mkdir -p keys
	"$(JAVA_HOME)/bin/keytool" -genkeypair -v -keystore $(KEYSTORE) -alias $(KEY_ALIAS) \
		-keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Yulo Partner, O=Yulo Stores, C=IN"
	@echo "Back up $(KEYSTORE) and its password. Build with: YULO_KEYSTORE_PASSWORD=... make apk"

clean:
	rm -rf android dist

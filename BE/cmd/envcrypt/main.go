package main

import (
	"fmt"
	"log"
	"os"

	"apppns-be/utils"
)

func main() {
	if len(os.Args) < 2 {
		fmt.Println("Usage:")
		fmt.Println("  go run ./cmd/envcrypt genkey")
		fmt.Println("  go run ./cmd/envcrypt encrypt <plaintext>")
		fmt.Println("  go run ./cmd/envcrypt decrypt <ENC[v1:...]>")
		os.Exit(1)
	}

	switch os.Args[1] {
	case "genkey":
		key, err := utils.GenerateMasterKey()
		if err != nil {
			log.Fatal(err)
		}
		fmt.Println(key)
	case "encrypt":
		if len(os.Args) < 3 {
			log.Fatal("missing plaintext argument")
		}
		key := utils.LoadMasterKey()
		if key == "" {
			log.Fatal("ENV_MASTER_KEY or .env.key is required")
		}
		out, err := utils.EncryptSecret(os.Args[2], key)
		if err != nil {
			log.Fatal(err)
		}
		fmt.Println(out)
	case "decrypt":
		if len(os.Args) < 3 {
			log.Fatal("missing ciphertext argument")
		}
		key := utils.LoadMasterKey()
		if key == "" {
			log.Fatal("ENV_MASTER_KEY or .env.key is required")
		}
		out, err := utils.DecryptSecret(os.Args[2], key)
		if err != nil {
			log.Fatal(err)
		}
		fmt.Println(out)
	default:
		log.Fatalf("unknown command: %s", os.Args[1])
	}
}


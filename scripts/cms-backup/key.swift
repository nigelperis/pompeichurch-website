import Foundation
import Security
import CryptoKit

// stdout goes directly to the parent process. Never run as a key display command.
guard CommandLine.arguments.count == 2, isatty(STDOUT_FILENO) == 0 else { exit(1) }
var query: [String:Any] = [
  kSecClass as String:kSecClassGenericPassword,
  kSecAttrAccount as String:"cms-preview-v1",
  kSecAttrService as String:"Pompei Church CMS recovery"
]
var get = query
get[kSecReturnData as String] = true
var data: CFTypeRef?
var status = SecItemCopyMatching(get as CFDictionary, &data)
if status == errSecItemNotFound && CommandLine.arguments[1] == "initialize" {
  query[kSecValueData as String] = SymmetricKey(size:.bits256).withUnsafeBytes { Data($0) }
  query[kSecAttrAccessible as String] = kSecAttrAccessibleWhenUnlockedThisDeviceOnly
  guard SecItemAdd(query as CFDictionary,nil) == errSecSuccess else {exit(2)}
  status = SecItemCopyMatching(get as CFDictionary, &data)
}
guard status == errSecSuccess, let bytes = data as? Data, bytes.count == 32 else {exit(3)}
FileHandle.standardOutput.write(bytes)

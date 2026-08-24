from cryptography.fernet import Fernet

# 1. Gerando a Chave de Segurança
# Em um cenário real, essa chave é salva em um arquivo de ambiente seguro
chave = Fernet.generate_key()
fernet = Fernet(chave)

# 2. A Informação Original (Texto Claro)
mensagem = "Nova_Tabela_de_Precos_2026"
print(f"Original: {mensagem}")

# 3. O Processo de Criptografia (Trancando)
# A informação precisa ser convertida para bytes (.encode) antes de passar pelo algoritmo
mensagem_criptografada = fernet.encrypt(mensagem.encode())
print(f"\nCriptografado: {mensagem_criptografada}")

# 4. O Processo de Descriptografia (Destrancando)
# Usamos a mesma chave para reverter e decodificar (.decode) de volta para texto
mensagem_descriptografada = fernet.decrypt(mensagem_criptografada).decode()
print(f"\nDescriptografado: {mensagem_descriptografada}")

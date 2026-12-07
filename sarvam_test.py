import os
import sys
from dotenv import load_dotenv
from sarvamai import SarvamAI

# Load environment variables from .env file
load_dotenv()

# Read the API key from the environment (never hardcoded, never printed)
api_key = os.environ.get("SARVAM_API_KEY")
if not api_key or not api_key.strip():
    print("Error: SARVAM_API_KEY is not set. Please set SARVAM_API_KEY in your .env file.")
    sys.exit(1)

# Initialize the Sarvam AI client
client = SarvamAI(api_subscription_key=api_key.strip())

# Make a chat completion call with sarvam-105b-conversations model
response = client.chat.completions(
    model="sarvam-105b-conversations",
    messages=[
        {"role": "user", "content": "Hello! Please give a brief greeting."}
    ]
)

# Print the reply
print(response.choices[0].message.content)

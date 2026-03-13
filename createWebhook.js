const axios = require("axios");

const storeHash = "jlmaubflvk";
const clientId = "";
const accessToken = "";

// ngrok / public URL
const destinationUrl = "";

const api = axios.create({
  baseURL: `https://api.bigcommerce.com/stores/${storeHash}/v3`,
  headers: {
    "X-Auth-Client": clientId,
    "X-Auth-Token": accessToken,
    "Content-Type": "application/json",
    Accept: "application/json",
  },
});

async function createRefundWebhook() {
  try {

    const response = await api.post("/hooks", {
      scope: "store/order/refund/created",
      destination: destinationUrl,
      is_active: true,
    });

    console.log("✅ Refund webhook created successfully");
    console.log(response.data);

  } catch (error) {

    console.error(
      "❌ Webhook creation failed:",
      error.response?.data || error.message
    );

  }
}


createRefundWebhook();

const axios = require("axios");

const storeHash = "jlmaubflvk";
const clientId = "1xri2jg0l7ptjlvel551842gcpsmqg";
const accessToken = "cvdi06560nkblk5b3heaqbe0gt7i0ym";

// ngrok / public URL
const destinationUrl = "https://b475-2405-201-4018-90a7-a4df-5daa-f4d6-addb.ngrok-free.app/order-events";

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
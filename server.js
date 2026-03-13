const express = require("express");
const axios = require("axios");
const nodemailer = require("nodemailer");
const bodyParser = require("body-parser");
const fs = require("fs");
const path = require("path");

const app = express();
app.use(bodyParser.json());

const storeHash = "jlmaubflvk";
const clientId = "1xri2jg0l7ptjlvel551842gcpsmqg";
const accessToken = "cvdi06560nkblk5b3heaqbe0gt7i0ym";

const v3Headers = {
  "X-Auth-Client": clientId,
  "X-Auth-Token": accessToken,
  Accept: "application/json",
  "Content-Type": "application/json",
};

const v2Headers = {
  "X-Auth-Token": accessToken,
  Accept: "application/json",
};

const transporter = nodemailer.createTransport({
  host: "smtp.gmail.com",
  port: 465,
  secure: true,
  auth: {
    user: "rdrori@clearstonecapitalpartners.com",
    pass: "kmfa gnui sjbo trbu",
  },
  tls: { rejectUnauthorized: false },
});

transporter.verify((err) => {
  if (err) {
    console.error("SMTP Error:", err);
  } else {
    console.log("SMTP Server Ready");
  }
});

function getFrontendLinks(orderId) {
  return {
    reviewOrderLink: `https://venuemarketplace.com/account.php?action=order_status&order_id=${orderId}`,
    ordersLink: `https://venuemarketplace.com/account.php?action=order_status`,
    accountLink: `https://venuemarketplace.com/account.php`,
    buyAgainLink: `https://venuemarketplace.com/search.php?mode=recurring`,
  };
}

async function sendRefundEmail(order, refundReason, itemsHTML, billingAddressHTML, shippingAddressHTML) {

  const templatePath = path.join(__dirname,"emailTemplates","orderRefunded.html");
  let template = fs.readFileSync(templatePath,"utf8");

  const rawDate = new Date(order.date_created);

  const orderDate = rawDate.toLocaleDateString("en-US",{
    year:"numeric",
    month:"long",
    day:"numeric"
  });

  const orderTime = rawDate.toLocaleTimeString("en-US",{
    hour:"2-digit",
    minute:"2-digit"
  });

  const refundTotal = parseFloat(order.total_inc_tax).toFixed(2);

  let paymentMethod = order.payment_method;
  if(!paymentMethod || paymentMethod === "N/A"){
    paymentMethod = "Original Payment Method";
  }

  let shippingMethod = order.shipping_method || "Standard Shipping";

  const {
    reviewOrderLink,
    ordersLink,
    accountLink,
    buyAgainLink
  } = getFrontendLinks(order.id);

  template = template
  .replace(/{{orderId}}/g, order.id)
  .replace(/{{customerName}}/g, order.billing_address.first_name)
  .replace(/{{orderTotal}}/g, refundTotal)
  .replace(/{{items}}/g, itemsHTML)
  .replace(/{{billingAddress}}/g, billingAddressHTML)
  .replace(/{{shippingAddress}}/g, shippingAddressHTML)
  .replace(/{{paymentMethod}}/g, paymentMethod)
  .replace(/{{shippingMethod}}/g, shippingMethod)
  .replace(/{{reviewOrderLink}}/g, reviewOrderLink)
  .replace(/{{ordersLink}}/g, ordersLink)
  .replace(/{{accountLink}}/g, accountLink)
  .replace(/{{buyAgainLink}}/g, buyAgainLink)
  .replace(/{{orderDate}}/g, orderDate)
  .replace(/{{orderTime}}/g, orderTime)
  .replace(/{{refundReason}}/g, refundReason);

  const mailOptions = {
    from: `"Venue Marketplace" <rdrori@clearstonecapitalpartners.com>`,
    to: order.billing_address.email,
    subject: `Your Refund Has Been Processed – Order #${order.id}`,
    html: template
  };

  const info = await transporter.sendMail(mailOptions);

  console.log(`Refund email sent for order ${order.id}`, info.messageId);
}

app.post("/order-events", async (req,res)=>{

try{

const scope = req.body.scope;
const orderId = req.body.data?.id;

if(scope !== "store/order/refund/created"){
  return res.send("ignored");
}

console.log("Refund webhook received for order",orderId);

const orderResp = await axios.get(
`https://api.bigcommerce.com/stores/${storeHash}/v2/orders/${orderId}`,
{headers:v2Headers}
);

const order = orderResp.data;

const refundResp = await axios.get(
`https://api.bigcommerce.com/stores/${storeHash}/v3/orders/${orderId}/payment_actions/refunds`,
{headers:v3Headers}
);

console.log("Refund API Response:", JSON.stringify(refundResp.data,null,2));

const refunds = refundResp.data.data || [];
const refund = refunds.length ? refunds[0] : null;

let refundReason = "";

if(refund){

  if(refund.reason && refund.reason.trim() !== ""){
    refundReason = refund.reason.trim();
  }

  else if(refund.staff_notes && refund.staff_notes.trim() !== ""){
    refundReason = refund.staff_notes.trim();
  }

}

if(!refundReason){

refundReason =
"Your refund has been issued because the order was canceled before shipment or a returned item was received by our warehouse.";

}

const itemsResp = await axios.get(
`https://api.bigcommerce.com/stores/${storeHash}/v2/orders/${orderId}/products`,
{headers:v2Headers}
);

const items = itemsResp.data;

let itemsHTML = "";

for (const item of items) {

  let imageUrl = "https://via.placeholder.com/100";
  let productUrl = `https://venuemarketplace.com/products/${item.product_id}`;

  try {

    const productResp = await axios.get(
      `https://api.bigcommerce.com/stores/${storeHash}/v3/catalog/products/${item.product_id}?include=primary_image`,
      { headers: v3Headers }
    );

    const product = productResp.data.data;

    if (product.primary_image?.url_standard) {
      imageUrl = product.primary_image.url_standard;
    }

    if (product.custom_url?.url) {
      productUrl = `https://venuemarketplace.com${product.custom_url.url}`;
    }

  } catch (e) {
    console.log("Product fetch failed", e.message);
  }

  const itemPrice = (item.price_inc_tax * item.quantity).toFixed(2);

  itemsHTML += `
  <table width="100%" style="margin-bottom:15px;border-bottom:1px solid #eee;padding-bottom:10px;">
    <tr>
      <td width="90">
        <a href="${productUrl}">
          <img src="${imageUrl}" width="80" style="border-radius:6px;">
        </a>
      </td>

      <td style="padding-left:10px;">
        <a href="${productUrl}" style="text-decoration:none;color:#000;font-weight:600;">
          ${item.name}
        </a>
        <div style="font-size:13px;color:#777;">
          Quantity: ${item.quantity}
        </div>
      </td>

      <td align="right" style="font-weight:700;">
        $${itemPrice}
      </td>
    </tr>
  </table>
  `;
}

const b = order.billing_address;

const billingAddressHTML =
`${b.first_name} ${b.last_name}, ${b.street_1}, ${b.city}, ${b.state} ${b.zip}, ${b.country}, Phone: ${b.phone}`;

let shippingAddressHTML = "N/A";

try{

const shipResp = await axios.get(
`https://api.bigcommerce.com/stores/${storeHash}/v2/orders/${orderId}/shipping_addresses`,
{headers:v2Headers}
);

if(shipResp.data.length){

const s = shipResp.data[0];

shippingAddressHTML =
`${s.first_name} ${s.last_name}, ${s.street_1}, ${s.city}, ${s.state} ${s.zip}, ${s.country}, Phone: ${s.phone}`;

}

}catch(e){}

await sendRefundEmail(
order,
refundReason,
itemsHTML,
billingAddressHTML,
shippingAddressHTML
);

res.send("refund email sent");

}catch(err){

console.log(err.response?.data || err.message);
res.status(500).send("error");

}

});

const PORT = 5000;

app.listen(PORT,()=>{
console.log("Refund webhook server running on port",PORT);
});
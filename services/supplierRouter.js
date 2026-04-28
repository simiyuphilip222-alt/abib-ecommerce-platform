// services/supplierRouter.js

function chooseSupplier(product) {
  const suppliers = [
    { name: "Zendrop", shipping: 3 },
    { name: "CJ", shipping: 7 },
  ];

  // Return supplier with lowest shipping cost
  return suppliers.sort((a, b) => a.shipping - b.shipping)[0];
}

// Export as default for ES Modules
export default chooseSupplier;
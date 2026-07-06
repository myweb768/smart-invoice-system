document.addEventListener("DOMContentLoaded", () => {
  // --- DOM Elements ---
  const form = document.querySelector("form");
  const invoiceNumInput = document.getElementById("autoInvoiceNumber");
  const countrySelect = document.getElementById("country-select");
  const flatDiscountInput = document.getElementById("flatDiscount");
  const grandTotalInput = document.getElementById("grandTotal");
  
  // Summary Table Elements
  const summaryTableBody = document.getElementById("summaryTableBody"); 
  const summaryTableFoot = document.querySelector(".table-with-footer tfoot");
  const invoiceSummarySection = summaryTableBody?.closest('div');

  // --- 1. Initialize Page State & Populate Dynamic Options ---
  function generateInvoiceNumber() {
    return `INV-${Date.now().toString().slice(-6)}-${Math.floor(1000 + Math.random() * 9000)}`;
  }
  invoiceNumInput.value = generateInvoiceNumber();

  // Populate Countries
  const countries = [
    { code: "BD", name: "Bangladesh" },
    { code: "US", name: "United States" },
    { code: "CN", name: "China" },
    { code: "IN", name: "India" }
  ];
  countries.forEach(c => {
    const opt = document.createElement("option");
    opt.value = c.code; opt.textContent = c.name;
    countrySelect.appendChild(opt);
  });

  // Dynamic Product Items Data
  const dynamicProducts = {
    "Fabrics": ["Cotton Denim", "Organic Linen", "Polyester Blend", "Premium Silk"],
    "Accessories & Trims": ["YKK Zippers", "Metallic Buttons", "Woven Labels", "Thread Spools"],
    "Finished Goods & CMT": ["Casual T-Shirts", "Slim Fit Jeans", "Cargo Shorts", "Tailored Blazers"]
  };

  // Function to inject dynamic options into optgroups
  function populateProducts(selectElement) {
    // Clear existing content inside optgroups first, keeping structure
    const optgroups = selectElement.querySelectorAll("optgroup");
    optgroups.forEach(group => {
      group.innerHTML = ""; // Clear existing
      const label = group.getAttribute("label");
      if (dynamicProducts[label]) {
        dynamicProducts[label].forEach(prod => {
          const opt = document.createElement("option");
          opt.value = prod.toLowerCase().replace(/\s+/g, "-");
          opt.textContent = prod;
          group.appendChild(opt);
        });
      }
    });
  }

  // Populate the very first product dropdown
  const initialProductSelect = document.getElementById("ourProducts");
  if (initialProductSelect) populateProducts(initialProductSelect);

  // Clear static table structures on start
  if (summaryTableBody) summaryTableBody.innerHTML = "";
  if (summaryTableFoot) summaryTableFoot.innerHTML = "";
  if (invoiceSummarySection) invoiceSummarySection.classList.add("hidden");

  // --- 2. Dynamic Item Fieldset & Action Buttons Logic ---
  const initialFieldset = document.querySelector('fieldset:has(#ourProducts)');
  
  function createActionButtons(showDelete = true) {
    const btnContainer = document.createElement("div");
    btnContainer.className = "flex items-center justify-end gap-3 mt-4 pr-5 action-buttons-container";
    
    let deleteBtnHtml = "";
    if (showDelete) {
      deleteBtnHtml = `
        <button type="button" class="delete-item-btn flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-rose-600 rounded-lg hover:bg-rose-700 transition-colors duration-200 cursor-pointer">
          <i class="fa-solid fa-trash-can"></i> Delete
        </button>
      `;
    }

    btnContainer.innerHTML = `
      ${deleteBtnHtml}
      <button type="button" class="add-item-btn flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 transition-colors duration-200 cursor-pointer">
        <i class="fa-solid fa-plus"></i> Add Item
      </button>
    `;
    return btnContainer;
  }

  function setupFieldsetEvents(fieldset) {
    const productSelect = fieldset.querySelector("select");
    const qtyInput = fieldset.querySelector('input[placeholder="Quantuty"]');
    const priceInput = fieldset.querySelector('input[placeholder="Unite Price"]');
    const totalInput = fieldset.querySelector('#totalPrice') || fieldset.querySelector('input[readonly]');

    function updateRowTotal() {
      const qty = parseFloat(qtyInput.value) || 0;
      const price = parseFloat(priceInput.value) || 0;
      totalInput.value = (qty * price).toFixed(2);
      calculateInvoiceSummary();
    }

    // Listens to keypress/input changes on all vital item fields
    qtyInput.addEventListener("input", updateRowTotal);
    priceInput.addEventListener("input", updateRowTotal);
    productSelect.addEventListener("change", updateRowTotal);
  }

  function handleAddItem(e) {
    e.preventDefault();
    
    const currentFieldset = this.closest('fieldset');
    currentFieldset.querySelector(".action-buttons-container")?.remove();

    const newFieldset = initialFieldset.cloneNode(true);
    
    newFieldset.querySelectorAll("input").forEach(input => {
      input.value = input.id === "totalPrice" ? "0.00" : "";
    });
    
    const newSelect = newFieldset.querySelector("select");
    newSelect.value = "default";
    populateProducts(newSelect); // Setup dynamic products for the new dropdown

    newFieldset.querySelector(".action-buttons-container")?.remove();
    setupFieldsetEvents(newFieldset);

    const actionBlock = createActionButtons(true);
    actionBlock.querySelector(".add-item-btn").addEventListener("click", handleAddItem);
    actionBlock.querySelector(".delete-item-btn").addEventListener("click", handleDeleteItem);
    newFieldset.appendChild(actionBlock);

    const summaryFieldset = document.querySelector('fieldset:has(#flatDiscount)');
    form.insertBefore(newFieldset, summaryFieldset);
    calculateInvoiceSummary();
  }

  function handleDeleteItem(e) {
    e.preventDefault();
    const fieldsetToKill = this.closest('fieldset');
    const allItemFieldsets = Array.from(document.querySelectorAll('fieldset:has(select[name="allProduct"])'));
    const targetedIndex = allItemFieldsets.indexOf(fieldsetToKill);

    if (targetedIndex === allItemFieldsets.length - 1 && targetedIndex > 0) {
      const remainingFieldset = allItemFieldsets[targetedIndex - 1];
      const showDeleteOption = remainingFieldset !== initialFieldset; 
      
      const newActionBlock = createActionButtons(showDeleteOption);
      newActionBlock.querySelector(".add-item-btn").addEventListener("click", handleAddItem);
      if (showDeleteOption) {
        newActionBlock.querySelector(".delete-item-btn").addEventListener("click", handleDeleteItem);
      }
      remainingFieldset.appendChild(newActionBlock);
    }

    fieldsetToKill.remove();
    calculateInvoiceSummary();
  }

  if (initialFieldset) {
    setupFieldsetEvents(initialFieldset);
    const initialActionBlock = createActionButtons(false); 
    initialActionBlock.querySelector(".add-item-btn").addEventListener("click", handleAddItem);
    initialFieldset.appendChild(initialActionBlock);
  }

  // --- 3. Dynamic Realtime Sync & Instant Table Visibility Framework ---
  function calculateInvoiceSummary() {
    let subTotal = 0;
    if (summaryTableBody) summaryTableBody.innerHTML = "";
    if (summaryTableFoot) summaryTableFoot.innerHTML = "";

    let hasActiveInputData = false;

    document.querySelectorAll('fieldset:has(select[name="allProduct"])').forEach(fieldset => {
      const productSelect = fieldset.querySelector("select");
      const productName = productSelect.options[productSelect.selectedIndex]?.text || "";
      const qtyStr = fieldset.querySelector('input[placeholder="Quantuty"]').value;
      const priceStr = fieldset.querySelector('input[placeholder="Unite Price"]').value;
      
      const qty = parseFloat(qtyStr) || 0;
      const price = parseFloat(priceStr) || 0;
      const total = qty * price;

      // Check if user has interacted/started writing anything at all in this section
      if (productSelect.value !== "default" || qtyStr.length > 0 || priceStr.length > 0) {
        hasActiveInputData = true;
      }

      // Add to table if product is picked and values exist
      if (productSelect.value !== "default" && qty > 0) {
        subTotal += total;

        const tr = document.createElement("tr");
        tr.innerHTML = `
          <td>${productName}</td>
          <td class="col-number">${qty}</td>
          <td class="col-number">$${price.toFixed(2)}</td>
          <td class="col-number">$${total.toFixed(2)}</td>
        `;
        summaryTableBody.appendChild(tr);
      }
    });

    // Toggle entire table visibility dynamically from keypress state
    if (hasActiveInputData) {
      invoiceSummarySection?.classList.remove("hidden");
      
      const footerRow = document.createElement("tr");
      footerRow.innerHTML = `
        <td colspan="3" class="font-bold">Total Expenses</td>
        <td class="col-number font-bold">$${subTotal.toFixed(2)}</td>
      `;
      summaryTableFoot.appendChild(footerRow);
    } else {
      invoiceSummarySection?.classList.add("hidden");
    }

    // Global calculations
    const discountPercent = parseFloat(flatDiscountInput.value) || 0;
    const discountAmount = subTotal * (discountPercent / 100);
    const grandTotal = Math.max(0, subTotal - discountAmount);
    
    grandTotalInput.value = grandTotal.toFixed(2);
  }

  flatDiscountInput.addEventListener("input", calculateInvoiceSummary);

  // --- 4. Form Actions ---
  form.addEventListener("reset", () => {
    setTimeout(() => {
      const allItemFieldsets = document.querySelectorAll('fieldset:has(select[name="allProduct"])');
      allItemFieldsets.forEach((fs, idx) => { if (idx > 0) fs.remove(); });

      const primaryFieldset = document.querySelector('fieldset:has(select[name="allProduct"])');
      if (primaryFieldset && !primaryFieldset.querySelector(".action-buttons-container")) {
        const resetActionBlock = createActionButtons(false);
        resetActionBlock.querySelector(".add-item-btn").addEventListener("click", handleAddItem);
        primaryFieldset.appendChild(resetActionBlock);
      }

      const firstSelect = primaryFieldset.querySelector("select");
      if (firstSelect) populateProducts(firstSelect);

      invoiceNumInput.value = generateInvoiceNumber();
      calculateInvoiceSummary();
    }, 20);
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (countrySelect.value === "default") {
      alert("Please select a destination country.");
      return;
    }
    alert("Invoice submitted successfully!");
  });
});
let TrAfectPreset = (trafec) => trafec ?
  `<div class="newsTrAfect display_flex justify_center align_center alignSelf_center">
    <span>${trafec}</span>
  </div>` : '';

let readMoreBTNShowValue = false;
let readMoreBTNShow = !readMoreBTNShowValue ? '' : `<div class="abtnlink readmore width_fitcontent">Citeste mai mult</div>`


let TrAfectFull = ``;

`<strong> *text* </strong>`

let AnuntPreset = (anunt) => anunt ?
  `<a href="./anunt?aID=${anunt.idAnunt}" class="abtnlink anews display_flex align_center flex_col">
    <div style="overflow-x: hidden; width: 100%" class="gap_1 display_flex flex_row alignSelf_start">  
      <div class="nnr display_flex justify_center align_center">
        ${anunt.dataAnunt}
      </div>
      ${TrAfectFull}
    </div>
    <div style="justify-content: space-between; width: 100% !important;" class="display_flex">
      <div style="flex: 1" class=" align_center textFadeRight news3">${anunt.titluAnunt}</div>
      ${readMoreBTNShow}
      </div>
  </a>` : '';


